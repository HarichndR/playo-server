const request = require('supertest');
vi.mock('razorpay', () => {
  return function() {
    this.orders = {
      create: async () => ({ id: 'order_test_123', amount: 100000, currency: 'INR' })
    };
  };
});
const User = require('../models/User');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const City = require('../models/City');

describe('Venues & Bookings API', () => {
  let app;
  let adminToken, userToken, venueId, adminUser, regularUser;

  beforeAll(() => {
    vi.resetModules();
    app = require('../server');
  });

  beforeEach(async () => {
    // Create Admin
    adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin'
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'password123'
    });
    adminToken = adminLogin.body.accessToken;

    // Create Regular User
    regularUser = await User.create({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'password123'
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'password123'
    });
    userToken = userLogin.body.accessToken;

    // Create a City
    const city = await City.create({
      name: 'Mumbai',
      state: 'Maharashtra'
    });

    // Create a Venue
    const venue = await Venue.create({
      name: 'Test Arena',
      description: 'The best arena in town',
      location: {
        address: '123 Sport St',
        city: city._id,
        state: 'Maharashtra',
        pincode: '400001'
      },
      sports: ['badminton', 'pickleball'],
      courts: [
        { name: 'Court 1', sport: 'badminton', pricePerHour: 500 }
      ],
      timings: { open: '06:00', close: '22:00' },
      adminId: adminUser._id
    });
    venueId = venue._id.toString();
  });

  describe('Venues', () => {
    it('should get all active venues', async () => {
      const res = await request(app).get('/api/venues');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.venues.length).toBeGreaterThan(0);
    });

    it('should filter venues by sport', async () => {
      const res = await request(app).get('/api/venues?sport=badminton');
      expect(res.statusCode).toBe(200);
      expect(res.body.venues[0].sports).toContain('badminton');
    });

    it('should get venue by ID', async () => {
      const res = await request(app).get(`/api/venues/${venueId}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.venue.name).toBe('Test Arena');
    });

    it('should allow users to toggle favourite', async () => {
      const res = await request(app)
        .post(`/api/venues/${venueId}/favourite`)
        .set('Authorization', `Bearer ${userToken}`);
      
      expect(res.statusCode).toBe(200);
      expect(res.body.isFavourite).toBe(true);
    });
  });

  describe('Bookings', () => {
    it('should create a pending booking and return Razorpay order', async () => {
      const venue = await Venue.findById(venueId);
      const courtId = venue.courts[0]._id.toString();

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          venueId,
          courtId,
          sport: 'badminton',
          date: new Date(),
          startTime: '10:00',
          endTime: '11:00',
          duration: 1
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('razorpay');
      expect(res.body.booking.status).toBe('pending');
    });

    it('should not allow overlapping bookings', async () => {
      const venue = await Venue.findById(venueId);
      const courtId = venue.courts[0]._id.toString();
      const date = new Date();
      date.setHours(0,0,0,0);

      // Create first booking
      await Booking.create({
        venue: venueId,
        court: { courtId, name: 'Court 1', sport: 'badminton' },
        bookedBy: adminUser._id,
        sport: 'badminton',
        date,
        startTime: '10:00',
        endTime: '11:00',
        status: 'confirmed',
        pricePerHour: 500,
        totalAmount: 500,
        duration: 1
      });

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          venueId,
          courtId,
          sport: 'badminton',
          date,
          startTime: '10:30',
          endTime: '11:30',
          duration: 1
        });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
    });
  });
});
