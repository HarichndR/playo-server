const Razorpay = require('razorpay');
const crypto = require('crypto');
const bookingService = require('../services/bookingService');
const venueService = require('../services/venueService');
const notificationService = require('../services/notificationService');
const Event = require('../models/Event');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Sport = require('../models/Sport');
const Notification = require('../models/Notification');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// @POST /api/bookings — Create booking + Razorpay order
exports.createBooking = async (req, res, next) => {
  try {
    const { venueId, courtId, sport, date, startTime, endTime, duration, players, isAdminManual, userId, paymentStatus, status } = req.body;

    const venue = await venueService.findVenueById(venueId);
    if (!venue || !venue.isActive) {
      return res.status(404).json({ success: false, message: 'Venue not found' });
    }

    const court = venue.courts.id(courtId);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });

    const sportId = court.sport || sport;
    const sportDoc = await Sport.findOne({ id: sportId });
    const minDuration = court.minDuration ?? sportDoc?.minDuration ?? 1;
    const maxDuration = court.maxDuration ?? sportDoc?.maxDuration ?? 4;
    const maxPlayers = court.maxPlayers || sportDoc?.maxPlayers || 6;

    if (duration < minDuration || duration > maxDuration) {
      return res.status(400).json({
        success: false,
        message: `Duration must be between ${minDuration} and ${maxDuration} hour(s) for ${sportId.replace('_', ' ')}`,
      });
    }

    // Check slot availability
    const conflict = await bookingService.findConflictingBooking(venueId, courtId, date, startTime, endTime);
    if (conflict) {
      return res.status(409).json({ success: false, message: 'Slot not available for this time' });
    }

    const totalAmount = court.pricePerHour * duration;

    // Handle Admin Manual Booking directly
    if (req.user.role === 'admin' && isAdminManual) {
      const targetUserId = userId || req.user._id;
      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'Target athlete not found' });
      }

      const rzpOrderId = `order_manual_${Date.now()}`;
      
      const booking = await bookingService.createBooking({
        venue: venueId,
        court: { courtId, name: court.name, sport: court.sport },
        bookedBy: targetUserId,
        sport,
        date: new Date(date),
        startTime,
        endTime,
        duration,
        players: players || [{ user: targetUserId, status: 'accepted' }],
        maxPlayers,
        pricePerHour: court.pricePerHour,
        totalAmount,
        razorpayOrderId: rzpOrderId,
        paymentStatus: paymentStatus || 'paid',
        status: status || 'confirmed',
      });

      // Populate venue details
      const populatedBooking = await booking.populate('venue', 'name location');

      // Create Event directly for the public list
      const event = await Event.create({
        booking: booking._id,
        venue: booking.venue._id,
        organizer: targetUserId,
        sport: booking.sport,
        title: `${booking.court.sport.replace('_', ' ')} at ${populatedBooking.venue.name}`,
        date: booking.date,
        startTime: booking.startTime,
        endTime: booking.endTime,
        maxPlayers,
        inviteCode: booking.inviteCode,
        players: booking.players || [],
        location: {
          city: populatedBooking.venue.location.city,
        },
      });

      await bookingService.updateBooking(booking._id, { eventId: event._id });

      // Update user stats
      await User.findByIdAndUpdate(targetUserId, {
        $inc: { 'stats.totalMatches': 1, 'stats.totalHoursPlayed': booking.duration },
      });

      return res.status(201).json({
        success: true,
        message: 'Manual booking recorded and event created successfully!',
        booking,
        event
      });
    }

    // Create Razorpay order (Skip in tests or if keys are placeholders)
    const isMockMode = process.env.NODE_ENV === 'test' ||
                      !process.env.RAZORPAY_KEY_ID ||
                      process.env.RAZORPAY_KEY_ID.includes('your_key');

    let rzpOrder;
    if (isMockMode) {
      rzpOrder = { id: `order_mock_${Math.random().toString(36).slice(2, 9)}`, amount: totalAmount * 100, currency: 'INR' };
    } else {
      rzpOrder = await razorpay.orders.create({
        amount: totalAmount * 100, // paise
        currency: 'INR',
        receipt: `booking_${Date.now()}`,
        notes: { venueId, courtId, sport, userId: req.user._id.toString() },
      });
    }

    // Create pending booking
    const booking = await bookingService.createBooking({
      venue: venueId,
      court: { courtId, name: court.name, sport: court.sport },
      bookedBy: req.user._id,
      sport,
      date: new Date(date),
      startTime,
      endTime,
      duration,
      players: players || [{ user: req.user._id, status: 'accepted' }],
      maxPlayers,
      pricePerHour: court.pricePerHour,
      totalAmount,
      razorpayOrderId: rzpOrder.id,
      paymentStatus: 'pending',
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      booking,
      razorpay: {
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @POST /api/bookings/verify-payment — Verify Razorpay & confirm booking
exports.verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;

    // Verify signature (Skip if mock order)
    if (!razorpay_order_id.startsWith('order_mock_')) {
      const body = razorpay_order_id + '|' + razorpay_payment_id;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest('hex');

      if (expectedSignature !== razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Payment verification failed' });
      }
    }

    const booking = await bookingService.confirmPayment(bookingId, {
      paymentId: razorpay_payment_id || `pay_mock_${Date.now()}`,
      signature: razorpay_signature || 'mock_sig',
    });

    await notificationService.sendBookingPendingApproval(booking, req.user);

    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    await Promise.all(
      admins.map((admin) =>
        Notification.create({
          recipient: admin._id,
          type: 'booking_confirmed',
          title: 'New Booking Needs Approval',
          message: `${req.user.name} paid for ${booking.sport?.replace('_', ' ')} at ${booking.venue?.name} on ${new Date(booking.date).toDateString()} (${booking.startTime}). Please confirm the booking.`,
          data: { bookingId: booking._id.toString() },
        })
      )
    );

    res.json({
      success: true,
      message: 'Payment received! Your booking is pending admin approval.',
      booking,
    });
  } catch (err) {
    next(err);
  }
};

// @GET /api/bookings/my — User's bookings
exports.getMyBookings = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { bookedBy: req.user._id };
    if (status) filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const bookings = await bookingService.findAllBookings(filter, { date: -1, startTime: -1 }, skip, parseInt(limit));
    const total = await bookingService.countBookings(filter);

    res.json({ success: true, bookings, total });
  } catch (err) {
    next(err);
  }
};

// @GET /api/bookings/:id — Booking detail
exports.getBookingById = async (req, res, next) => {
  try {
    const booking = await bookingService.findBookingById(req.params.id, [
      { path: 'venue', select: 'name images location amenities' },
      { path: 'bookedBy', select: 'name avatar phone' },
      { path: 'players.user', select: 'name avatar' }
    ]);

    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.bookedBy._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
};

// @POST /api/bookings/:id/cancel
exports.cancelBooking = async (req, res, next) => {
  try {
    const booking = await bookingService.findBookingById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.bookedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Already cancelled' });
    }

    await bookingService.updateBooking(req.params.id, { status: 'cancelled' });
    res.json({ success: true, message: 'Booking cancelled' });
  } catch (err) {
    next(err);
  }
};

// @POST /api/bookings/invite/:code — Join via invite code
exports.joinByInviteCode = async (req, res, next) => {
  try {
    const Booking = require('../models/Booking');
    const booking = await Booking.findOne({ inviteCode: req.params.code, status: 'confirmed' })
      .populate('venue', 'name images location')
      .populate('bookedBy', 'name avatar');

    if (!booking) return res.status(404).json({ success: false, message: 'Invalid or expired invite' });

    const alreadyJoined = booking.players.some(
      (p) => p.user && p.user.toString() === req.user._id.toString()
    );
    if (alreadyJoined) return res.json({ success: true, booking, message: 'Already in this game' });

    if (booking.players.length >= booking.maxPlayers) {
      return res.status(400).json({ success: false, message: 'Game is full' });
    }

    booking.players.push({ user: req.user._id, status: 'accepted' });
    await booking.save();

    if (booking.eventId) {
      const event = await Event.findById(booking.eventId);
      if (event) {
        const alreadyInEvent = event.players.some(
          (p) => p.user?.toString() === req.user._id.toString()
        );
        if (!alreadyInEvent) {
          event.players.push({ user: req.user._id, status: 'accepted' });
          await event.save();
        }
      }
    }

    res.json({ success: true, booking, message: 'Joined the match successfully!' });
  } catch (err) {
    next(err);
  }
};

// @GET /api/bookings — Admin: all bookings
exports.getAllBookings = async (req, res, next) => {
  try {
    const { status, sport, venueId, date, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (sport) filter.sport = sport;
    if (venueId) filter.venue = venueId;

    if (date) {
      const startDate = new Date(date);
      startDate.setUTCHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setUTCHours(23, 59, 59, 999);
      filter.date = { $gte: startDate, $lte: endDate };
    }

    if (search) {
      const [matchedUsers, matchedVenues] = await Promise.all([
        User.find({
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } }
          ]
        }).select('_id'),
        require('../models/Venue').find({
          name: { $regex: search, $options: 'i' }
        }).select('_id')
      ]);

      const userIds = matchedUsers.map(u => u._id);
      const venueIds = matchedVenues.map(v => v._id);

      filter.$or = [
        { bookedBy: { $in: userIds } },
        { venue: { $in: venueIds } },
        { sport: { $regex: search, $options: 'i' } },
        { 'court.name': { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const bookings = await Booking.find(filter)
      .populate('venue', 'name location')
      .populate('bookedBy', 'name email phone')
      .sort({ date: -1, startTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Booking.countDocuments(filter);
    res.json({ success: true, bookings, total });
  } catch (err) {
    next(err);
  }
};
// @GET /api/bookings/revenue — Admin: revenue stats
exports.getRevenueStats = async (req, res, next) => {
  try {
    const Booking = require('../models/Booking');
    const stats = await Booking.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } }
    ]);
    res.json({ success: true, stats: stats[0] || { total: 0, count: 0 } });
  } catch (err) {
    next(err);
  }
};

// @PATCH /api/bookings/:id/confirm — Admin/Staff: Approve booking & create event
exports.confirmBookingAdmin = async (req, res, next) => {
  try {
    const booking = await bookingService.findBookingById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.status === 'confirmed') {
      return res.status(400).json({ success: false, message: 'Booking is already confirmed' });
    }

    // Confirm booking status
    booking.status = 'confirmed';
    await booking.save();

    // Create event for this booking
    const event = await Event.create({
      booking: booking._id,
      venue: booking.venue._id,
      organizer: booking.bookedBy,
      sport: booking.sport,
      title: `${booking.court.sport.replace('_', ' ')} at ${booking.venue.name}`,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      maxPlayers: booking.maxPlayers,
      inviteCode: booking.inviteCode,
      players: booking.players,
    });

    booking.eventId = event._id;
    await booking.save();

    // Update user stats
    await User.findByIdAndUpdate(booking.bookedBy, {
      $inc: { 'stats.totalMatches': 1, 'stats.totalHoursPlayed': booking.duration },
    });

    // Send notifications
    await notificationService.sendBookingConfirmation(booking, req.user);

    res.json({ success: true, message: 'Booking approved and event activated!', booking, event });
  } catch (err) {
    next(err);
  }
};

// @PATCH /api/bookings/:id/payment — Admin/Staff: Manually toggle booking payment status
exports.updatePaymentStatusAdmin = async (req, res, next) => {
  try {
    const { paymentStatus } = req.body;
    if (!['pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payment status value' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    booking.paymentStatus = paymentStatus;
    await booking.save();

    res.json({ success: true, message: 'Payment status updated successfully', booking });
  } catch (err) {
    next(err);
  }
};

// @PATCH /api/bookings/:id — Admin: Edit booking
exports.updateBookingAdmin = async (req, res, next) => {
  try {
    const Booking = require('../models/Booking');
    const booking = await Booking.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, message: 'Booking updated successfully', booking });
  } catch (err) {
    next(err);
  }
};

// @DELETE /api/bookings/:id — Admin: Delete booking
exports.deleteBookingAdmin = async (req, res, next) => {
  try {
    const Booking = require('../models/Booking');
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    // Also delete event if it exists
    if (booking.eventId) {
        await require('../models/Event').findByIdAndDelete(booking.eventId);
    }
    res.json({ success: true, message: 'Booking deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// @POST /api/bookings/:id/cancel-request
exports.cancelRequest = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('venue', 'name');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.bookedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    booking.notes = `${booking.notes || ''}\n[CANCEL_REQUESTED ${new Date().toISOString()}]`.trim();
    await booking.save();

    await Notification.create({
      recipient: req.user._id,
      type: 'booking_cancelled',
      title: 'Cancellation Request Sent',
      message: `Your cancellation request for ${booking.venue?.name || 'the venue'} has been submitted. Our team will review it shortly.`,
      data: { bookingId: booking._id.toString() },
    });

    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    await Promise.all(
      admins.map((admin) =>
        Notification.create({
          recipient: admin._id,
          type: 'booking_cancelled',
          title: 'Cancellation Request',
          message: `${req.user.name} requested cancellation for booking at ${booking.venue?.name || 'venue'} on ${new Date(booking.date).toDateString()}.`,
          data: { bookingId: booking._id.toString() },
        })
      )
    );

    res.json({ success: true, message: 'Cancellation request sent' });
  } catch (err) {
    next(err);
  }
};
