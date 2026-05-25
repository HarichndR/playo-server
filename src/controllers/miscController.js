const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const User = require('../models/User');
const cloudinary = require('../config/cloudinary');

exports.getPlatformStats = async (req, res, next) => {
  try {
    const [venues, bookings, users] = await Promise.all([
      Venue.countDocuments({ isActive: true }),
      Booking.countDocuments({ status: { $in: ['confirmed', 'completed'] } }),
      User.countDocuments({}),
    ]);

    // Format for high-fidelity display (e.g. 500+ logic)
    res.json({
      success: true,
      stats: [
        { value: `${venues}+`, label: 'Premium Venues', raw: venues },
        { value: `${Math.floor(bookings/10)*10}+`, label: 'Confirmed Bookings', raw: bookings },
        { value: `${Math.floor(users/10)*10}+`, label: 'Active Athletes', raw: users },
      ]
    });
  } catch (err) {
    next(err);
  }
};

exports.getSports = async (req, res, next) => {
  try {
    const list = ['pickleball', 'badminton', 'box_cricket', 'volleyball'];
    const sports = list.map(s => ({
      id: s,
      name: s.replace('_', ' ')
    }));
    res.json({ success: true, sports });
  } catch (err) {
    next(err);
  }
};

exports.uploadImage = async (req, res, next) => {
  try {
    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, message: 'No image data provided' });
    }

    // Upload direct base64 string to Cloudinary
    const result = await cloudinary.uploader.upload(image, {
      folder: 'playo_assets',
    });

    res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
    });
  } catch (err) {
    next(err);
  }
};
