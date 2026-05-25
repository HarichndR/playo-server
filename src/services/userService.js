const User = require('../models/User');

exports.findUserById = async (id) => {
  return await User.findById(id).select('-password');
};

exports.updateUser = async (id, userData) => {
  return await User.findByIdAndUpdate(id, userData, { new: true, runValidators: true }).select('-password');
};

exports.getLeaderboard = async (filter, sort, limit) => {
  return await User.find(filter)
    .select('name avatar skillLevel rating stats sports')
    .sort(sort)
    .limit(limit);
};

exports.getAnalytics = async (userId) => {
  const Booking = require('../models/Booking');
  const user = await User.findById(userId);
  
  const [bookings, sportBreakdown] = await Promise.all([
    Booking.find({ bookedBy: userId, status: 'completed' })
      .select('sport date duration totalAmount')
      .sort({ date: -1 })
      .limit(30),
    Booking.aggregate([
      { $match: { bookedBy: userId, status: 'completed' } },
      { $group: { _id: '$sport', count: { $sum: 1 }, totalHours: { $sum: '$duration' } } },
    ]),
  ]);

  const monthlyActivity = await Booking.aggregate([
    {
      $match: {
        bookedBy: userId,
        status: 'completed',
        date: { $gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) },
      },
    },
    {
      $group: {
        _id: { month: { $month: '$date' }, year: { $year: '$date' } },
        matches: { $sum: 1 },
        hours: { $sum: '$duration' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  return {
    totalMatches: user.stats.totalMatches,
    totalHours: user.stats.totalHoursPlayed,
    sportBreakdown,
    monthlyActivity,
    recentBookings: bookings,
  };
};

exports.toggleUserActive = async (id) => {
  const user = await User.findById(id);
  if (!user) return null;
  user.isActive = !user.isActive;
  await user.save({ validateBeforeSave: false });
  return user.isActive;
};

const isMatchEnded = (date, endTime) => {
  const matchEnd = new Date(date);
  const [h, m] = (endTime || '23:59').split(':').map(Number);
  matchEnd.setHours(h, m || 0, 0, 0);
  return matchEnd < new Date();
};

const collectTeammates = (participants, userId, alreadyRatedIds) => {
  const teammates = [];
  const seen = new Set();

  for (const p of participants) {
    const uid = (p._id || p)?.toString();
    if (!uid || uid === userId || seen.has(uid) || alreadyRatedIds.has(uid)) continue;
    seen.add(uid);
    teammates.push({
      _id: uid,
      name: p.name || 'Player',
      avatar: p.avatar || '',
      skillLevel: p.skillLevel || 'beginner',
    });
  }
  return teammates;
};

// Matches ended where current user still has teammates to rate
exports.getPendingRatings = async (userId) => {
  const Event = require('../models/Event');
  const Booking = require('../models/Booking');
  const uid = userId.toString();
  const pending = [];
  const seenBookings = new Set();

  const events = await Event.find({
    $or: [
      { organizer: userId },
      { 'players.user': userId, 'players.status': { $in: ['accepted', 'invited'] } },
    ],
  })
    .populate('venue', 'name')
    .populate('organizer', 'name avatar skillLevel')
    .populate('players.user', 'name avatar skillLevel')
    .sort({ date: -1 })
    .limit(30);

  for (const event of events) {
    if (!isMatchEnded(event.date, event.endTime) && event.status !== 'completed') continue;

    const bookingId = (event.booking?._id || event.booking)?.toString();
    if (bookingId && seenBookings.has(bookingId)) continue;
    if (bookingId) seenBookings.add(bookingId);

    const alreadyRated = new Set(
      (event.ratings || [])
        .filter((r) => r.rater?.toString() === uid)
        .map((r) => r.rated?.toString())
    );

    const participants = [];
    if (event.organizer && event.organizer._id?.toString() !== uid) {
      participants.push(event.organizer);
    }
    for (const p of event.players || []) {
      if (['accepted', 'invited'].includes(p.status) && p.user) {
        participants.push(p.user);
      }
    }

    const players = collectTeammates(participants, uid, alreadyRated);
    if (players.length === 0) continue;

    pending.push({
      eventId: event._id,
      bookingId: bookingId || event.booking,
      sport: event.sport,
      title: event.title,
      venueName: event.venue?.name || 'Arena',
      date: event.date,
      startTime: event.startTime,
      endTime: event.endTime,
      players,
    });
  }

  const bookings = await Booking.find({
    $or: [
      { bookedBy: userId },
      { 'players.user': userId, 'players.status': 'accepted' },
    ],
    status: { $in: ['confirmed', 'completed'] },
  })
    .populate('venue', 'name')
    .populate('bookedBy', 'name avatar skillLevel')
    .populate('players.user', 'name avatar skillLevel')
    .sort({ date: -1 })
    .limit(20);

  for (const booking of bookings) {
    const bookingId = booking._id.toString();
    if (seenBookings.has(bookingId)) continue;
    if (!isMatchEnded(booking.date, booking.endTime) && booking.status !== 'completed') continue;
    seenBookings.add(bookingId);

    let alreadyRated = new Set();
    if (booking.eventId) {
      const linked = await Event.findById(booking.eventId).select('ratings');
      if (linked) {
        alreadyRated = new Set(
          (linked.ratings || [])
            .filter((r) => r.rater?.toString() === uid)
            .map((r) => r.rated?.toString())
        );
      }
    }

    const participants = [];
    if (booking.bookedBy && booking.bookedBy._id?.toString() !== uid) {
      participants.push(booking.bookedBy);
    }
    for (const p of booking.players || []) {
      if (p.user) participants.push(p.user);
    }

    const players = collectTeammates(participants, uid, alreadyRated);
    if (players.length === 0) continue;

    pending.push({
      eventId: booking.eventId || null,
      bookingId,
      sport: booking.sport,
      title: `${booking.sport?.replace('_', ' ')} at ${booking.venue?.name || 'Arena'}`,
      venueName: booking.venue?.name || 'Arena',
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      players,
    });
  }

  return pending.slice(0, 5);
};
