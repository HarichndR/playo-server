const userService = require('../services/userService');
const Booking = require('../models/Booking');
const User = require('../models/User');

// @GET /api/users/profile — My profile
exports.getProfile = async (req, res, next) => {
  try {
    const user = await userService.findUserById(req.user._id);
    // Explicitly populate if needed or use service
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/users/profile — Update profile
exports.updateProfile = async (req, res, next) => {
  try {
    const user = await userService.updateUser(req.user._id, req.body);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// @GET /api/users/:id — Public profile
exports.getPublicProfile = async (req, res, next) => {
  try {
    const user = await userService.findUserById(req.params.id);
    if (!user || !user.isActive) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// @GET /api/users/leaderboard — Top players per sport
exports.getLeaderboard = async (req, res, next) => {
  try {
    const { sport, period = 'all', limit = 20 } = req.query;

    let dateFilter = {};
    if (period === 'weekly' || period === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      dateFilter = { createdAt: { $gte: weekAgo } };
    } else if (period === 'monthly' || period === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      dateFilter = { createdAt: { $gte: monthAgo } };
    }

    const sortField = sport ? `rating.${sport}` : 'rating.overall';
    const users = await userService.getLeaderboard({ isActive: true, ...dateFilter }, { [sortField]: -1 }, parseInt(limit));

    res.json({ success: true, leaderboard: users });
  } catch (err) {
    next(err);
  }
};

// @GET /api/users/analytics — My activity analytics
exports.getAnalytics = async (req, res, next) => {
  try {
    const analytics = await userService.getAnalytics(req.user._id);
    res.json({ success: true, analytics });
  } catch (err) {
    next(err);
  }
};

// @GET /api/users/pending-ratings — Matches needing player ratings
exports.getPendingRatings = async (req, res, next) => {
  try {
    const pending = await userService.getPendingRatings(req.user._id);
    res.json({ success: true, pending });
  } catch (err) {
    next(err);
  }
};

// @POST /api/users/rate/:userId — Rate a player after match
exports.ratePlayer = async (req, res, next) => {
  try {
    const { bookingId, score, comment, sport, perceivedSkill } = req.body;
    if (req.params.userId === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot rate yourself' });
    }

    const Booking = require('../models/Booking');
    const Event = require('../models/Event');
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(400).json({ success: false, message: 'Booking not found' });
    }

    const matchEnd = new Date(booking.date);
    const [endH, endM] = (booking.endTime || '23:59').split(':').map(Number);
    matchEnd.setHours(endH, endM || 0, 0, 0);
    const isPastMatch = matchEnd < new Date();
    const canRate = booking.status === 'completed' ||
      (['confirmed', 'completed'].includes(booking.status) && isPastMatch);

    if (!canRate) {
      return res.status(400).json({ success: false, message: 'Can only rate after the match has ended' });
    }

    if (booking.eventId) {
      const event = await Event.findById(booking.eventId);
      const alreadyRated = event?.ratings?.some(
        (r) =>
          r.rater?.toString() === req.user._id.toString() &&
          r.rated?.toString() === req.params.userId
      );
      if (alreadyRated) {
        return res.status(400).json({ success: false, message: 'You already rated this player for this match' });
      }
    }

    const targetUser = await User.findById(req.params.userId);
    if (!targetUser) return res.status(404).json({ success: false, message: 'User not found' });

    const oldTotal = targetUser.rating.overall * targetUser.rating.totalRatings;
    const newTotalRatings = targetUser.rating.totalRatings + 1;
    const newOverall = (oldTotal + score) / newTotalRatings;

    targetUser.rating.overall = Math.round(newOverall * 10) / 10;
    targetUser.rating.totalRatings = newTotalRatings;
    if (sport && targetUser.rating[sport] !== undefined) {
      targetUser.rating[sport] = score;
    }

    await targetUser.save({ validateBeforeSave: false });

    if (booking.eventId) {
      const ratingEntry = {
        rater: req.user._id,
        rated: req.params.userId,
        score,
        comment: comment || '',
      };
      if (perceivedSkill) ratingEntry.perceivedSkill = perceivedSkill;
      await Event.findByIdAndUpdate(booking.eventId, {
        $push: { ratings: ratingEntry },
      });
    }

    const notificationService = require('../services/notificationService');
    await notificationService.sendRatingNotification(req.params.userId, req.user.name, score);

    res.json({ success: true, message: 'Rating submitted' });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/users/:id/toggle-active — Admin: ban/unban user
exports.toggleUserActive = async (req, res, next) => {
  try {
    const isActive = await userService.toggleUserActive(req.params.id);
    if (isActive === null) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, isActive });
  } catch (err) {
    next(err);
  }
};

// @GET /api/users — Admin: all users
exports.getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (search) filter.$or = [
      { name: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
    ];

    const users = await User.find(filter)
      .select('name email phone role skillLevel stats rating isActive createdAt')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    const total = await User.countDocuments(filter);
    res.json({ success: true, users, total });
  } catch (err) {
    next(err);
  }
};
// @GET /api/users/stats — Admin: user growth stats
exports.getUserStats = async (req, res, next) => {
  try {
    const User = require('../models/User');
    const total = await User.countDocuments({ isActive: true });
    const athletes = await User.countDocuments({ isActive: true, role: 'user' });
    res.json({ success: true, stats: { total, athletes } });
  } catch (err) {
    next(err);
  }
};

exports.createUser = async (req, res, next) => {
  try {
    const User = require('../models/User');
    const { name, email, phone, password, role = 'user', skillLevel = 'Beginner' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }
    const user = await User.create({ name, email, phone, password, role, skillLevel });
    res.status(201).json({ success: true, message: 'User created successfully', user });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/users/:id — Admin: Edit user
exports.updateUserAdmin = async (req, res, next) => {
  try {
    const User = require('../models/User');
    const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User updated successfully', user });
  } catch (err) {
    next(err);
  }
};

// @DELETE /api/users/:id — Admin: Delete user
exports.deleteUserAdmin = async (req, res, next) => {
  try {
    const User = require('../models/User');
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    next(err);
  }
};
