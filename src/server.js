require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const securityHeaders = require('./middleware/securityHeaders');
const cron = require('node-cron');

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./config/logger');

const authRoutes = require('./routes/authRoutes');
const venueRoutes = require('./routes/venueRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const userRoutes = require('./routes/userRoutes');
const eventRoutes = require('./routes/eventRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const cityRoutes = require('./routes/cityRoutes');
const sportRoutes = require('./routes/sportRoutes');
const miscRoutes = require('./routes/miscRoutes');
const staffRoutes = require('./routes/staffRoutes');
const galleryRoutes = require('./routes/galleryRoutes');

const app = express();

// ─── Connect Database ───────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  connectDB();
}

// ─── CORS Middleware (Top Priority) ────────────────────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://localhost:3001'];

app.use(cors({
  origin: process.env.ALLOW_ALL_CORS === 'true' ? true : allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  optionsSuccessStatus: 200, // Some legacy browsers choke on 204
}));

// ─── Security Middleware ────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: false,
}));

// Global rate limiter
const globalLimiter = process.env.NODE_ENV === 'test'
  ? (req, res, next) => next()
  : rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    message: { success: false, message: 'Too many requests, please try again later' },
  });
app.use(globalLimiter);
app.use(securityHeaders);

// Auth rate limiter (stricter)
const authLimiter = process.env.NODE_ENV === 'test'
  ? (req, res, next) => next()
  : rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { success: false, message: 'Too many auth attempts' },
  });

// ─── Core Middleware ────────────────────────────────────────────────────────
app.use(morgan(process.env.NODE_ENV === 'development' ? 'dev' : 'combined', {
  stream: { write: (message) => logger.info(message.trim()) },
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Health Check ───────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ success: true, message: 'Playo API running 🏸', env: process.env.NODE_ENV });
});

// ─── Routes ─────────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/cities', cityRoutes);
app.use('/api/sports', sportRoutes);
app.use('/api/platform', miscRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/gallery', galleryRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Error Handler ──────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Cron Jobs ──────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  // Send match reminders 1 hour before start (runs every 15 minutes)
  cron.schedule('*/15 * * * *', async () => {
    try {
      const Booking = require('./models/Booking');
      const notificationService = require('./services/notificationService');
      const now = new Date();
      const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

      // Find bookings starting in ~60 minutes that haven't been reminded
      const bookings = await Booking.find({
        status: 'confirmed',
        date: {
          $gte: new Date(now.toDateString()),
          $lte: new Date(oneHourLater.toDateString() + ' 23:59:59'),
        },
      }).populate('bookedBy', 'phone fcmToken');

      for (const booking of bookings) {
        const [bHour, bMin] = booking.startTime.split(':').map(Number);
        const bookingTime = new Date(booking.date);
        bookingTime.setHours(bHour, bMin, 0, 0);
        const diff = (bookingTime - now) / (1000 * 60); // minutes
        if (diff >= 55 && diff <= 70) {
          await notificationService.sendMatchReminder(booking);
        }
      }
    } catch (err) {
      console.error('Cron error:', err.message);
    }
  });

  // Mark past bookings and events as completed
  cron.schedule('0 * * * *', async () => {
    try {
      const Booking = require('./models/Booking');
      const Event = require('./models/Event');
      const now = new Date();
      await Booking.updateMany(
        { status: 'confirmed', date: { $lt: now } },
        { status: 'completed' }
      );
      await Event.updateMany(
        { status: 'upcoming', date: { $lt: now } },
        { status: 'completed' }
      );
    } catch (err) {
      console.error('Cron complete error:', err.message);
    }
  });
}

// ─── Start Server ────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, '0.0.0.0', () => {
    logger.info(`🚀 Playo API running on http://0.0.0.0:${PORT}`);
    logger.info(`📱 Environment: ${process.env.NODE_ENV}`);
  });
}

module.exports = app;
