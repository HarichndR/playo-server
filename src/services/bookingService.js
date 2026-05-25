const Booking = require('../models/Booking');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const User = require('../models/User');

exports.findConflictingBooking = async (venueId, courtId, date, startTime, endTime) => {
  return await Booking.findOne({
    venue: venueId,
    'court.courtId': courtId,
    date: new Date(date),
    status: { $in: ['pending', 'confirmed'] },
    $or: [
      { startTime: { $lt: endTime }, endTime: { $gt: startTime } },
    ],
  });
};

exports.createBooking = async (bookingData) => {
  return await Booking.create(bookingData);
};

exports.findBookingById = async (id, populates = []) => {
  let query = Booking.findById(id);
  populates.forEach(p => {
    query = query.populate(p);
  });
  return await query;
};

exports.updateBooking = async (id, updateData) => {
  return await Booking.findByIdAndUpdate(id, updateData, { new: true });
};

exports.findAllBookings = async (filter, sort, skip, limit) => {
  return await Booking.find(filter)
    .populate('venue', 'name images location')
    .sort(sort)
    .skip(skip)
    .limit(limit);
};

exports.countBookings = async (filter) => {
  return await Booking.countDocuments(filter);
};

// Payment received — booking stays pending until admin confirms
exports.confirmPayment = async (bookingId, paymentData) => {
  const booking = await Booking.findByIdAndUpdate(
    bookingId,
    {
      razorpayPaymentId: paymentData.paymentId,
      razorpaySignature: paymentData.signature,
      paymentStatus: 'paid',
      status: 'pending',
    },
    { new: true }
  ).populate('venue', 'name location');
  return booking;
};
