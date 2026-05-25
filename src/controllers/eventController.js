const eventService = require('../services/eventService');
const notificationService = require('../services/notificationService');
const Booking = require('../models/Booking');
const Venue = require('../models/Venue');
const City = require('../models/City');

// @GET /api/events — Public events feed
exports.getEvents = async (req, res, next) => {
  try {
    const { sport, city, status = 'upcoming', page = 1, limit = 12 } = req.query;
    const filter = { isPublic: true };
    if (sport) filter.sport = sport;
    if (status) filter.status = status;

    // Resolve city name → ObjectId for filtering
    if (city) {
      const cityDoc = await City.findOne({ name: new RegExp(`^${city}$`, 'i') });
      if (cityDoc) {
        filter['location.city'] = cityDoc._id;
      } else {
        return res.json({ success: true, events: [], total: 0 });
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const events = await eventService.findAllEvents(filter, { date: 1 }, skip, parseInt(limit));
    const total = await eventService.countEvents(filter);

    res.json({ success: true, events, total });
  } catch (err) {
    next(err);
  }
};

// @GET /api/events/:id — Event detail
exports.getEventById = async (req, res, next) => {
  try {
    const event = await eventService.findEventById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    res.json({ success: true, event });
  } catch (err) {
    next(err);
  }
};

// @POST /api/events — Create public event from booking
exports.createEvent = async (req, res, next) => {
  try {
    const { bookingId, title, description, maxPlayers, isPublic } = req.body;
    const booking = await Booking.findById(bookingId).populate('venue');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.bookedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const event = await eventService.createEvent({
      booking: bookingId,
      venue: booking.venue._id,
      location: {
        city: booking.venue.location.city,
      },
      organizer: req.user._id,
      sport: booking.sport,
      title,
      description,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      maxPlayers: maxPlayers || booking.maxPlayers,
      inviteCode: booking.inviteCode,
      isPublic: isPublic !== undefined ? isPublic : true,
      players: booking.players,
    });

    res.status(201).json({ success: true, event });
  } catch (err) {
    next(err);
  }
};

// @POST /api/events/:id/join — Request to join an event (requires host confirmation)
exports.joinEvent = async (req, res, next) => {
  try {
    const event = await eventService.findEventById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    // Check if slot accepts more pending requests
    const acceptedCount = event.players.filter(p => p.status === 'accepted').length;
    if (acceptedCount >= event.maxPlayers) {
      return res.status(400).json({ success: false, message: 'This match is already full' });
    }

    const alreadyJoined = event.players.some(p => p.user?._id?.toString() === req.user._id.toString());
    if (alreadyJoined) {
      const playerRecord = event.players.find(p => p.user?._id?.toString() === req.user._id.toString());
      return res.status(400).json({ 
        success: false, 
        message: playerRecord.status === 'pending_host_approval' 
          ? 'Your join request is already pending host approval' 
          : 'You have already joined or registered for this match' 
      });
    }

    event.players.push({ user: req.user._id, status: 'pending_host_approval' });
    await event.save();

    res.json({ 
      success: true, 
      message: 'Request sent! Awaiting host organizer approval.', 
      status: 'pending_host_approval' 
    });
  } catch (err) {
    next(err);
  }
};

// @GET /api/events/my — User's events (?hosted=true | ?joined=true)
exports.getMyEvents = async (req, res, next) => {
  try {
    const { status, hosted, joined, page = 1, limit = 20 } = req.query;
    let filter = {};

    if (hosted === 'true') {
      filter = { organizer: req.user._id };
    } else if (joined === 'true') {
      filter = {
        'players.user': req.user._id,
        organizer: { $ne: req.user._id },
      };
    } else {
      filter = {
        $or: [
          { organizer: req.user._id },
          { 'players.user': req.user._id },
        ],
      };
    }

    if (status) filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const events = await eventService.findAllEvents(filter, { date: -1 }, skip, parseInt(limit));
    const total = await eventService.countEvents(filter);

    res.json({ success: true, events, total });
  } catch (err) {
    next(err);
  }
};

// @GET /api/events/:id/share — Share event info
exports.getShareInfo = async (req, res, next) => {
  try {
    const event = await eventService.findEventById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const inviteCode = event.inviteCode || event.booking?.inviteCode;
    const shareUrl = `${baseUrl}/events/${event._id}`;
    const inviteUrl = inviteCode ? `${baseUrl}/join/${inviteCode}` : shareUrl;
    const shareText = `Join me for ${event.sport.replace('_', ' ')} at ${event.venue.name} on ${new Date(event.date).toDateString()}!${inviteCode ? ` Invite code: ${inviteCode}` : ''}`;

    res.json({ success: true, shareUrl, inviteUrl, inviteCode, shareText });
  } catch (err) {
    next(err);
  }
};

// @PATCH /api/events/:id/players/:playerId/approve — Host: Accept a player request
exports.approvePlayerJoin = async (req, res, next) => {
  try {
    const { id, playerId } = req.params;
    const event = await eventService.findEventById(id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    // Verify organizer (host) permissions
    if (event.organizer._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized: Only the host organizer can approve players' });
    }

    const player = event.players.find(p => p.user?._id?.toString() === playerId);
    if (!player) return res.status(404).json({ success: false, message: 'Player request not found' });

    if (player.status === 'accepted') {
      return res.status(400).json({ success: false, message: 'Player is already accepted' });
    }

    const acceptedCount = event.players.filter(p => p.status === 'accepted').length;
    if (acceptedCount >= event.maxPlayers) {
      return res.status(400).json({ success: false, message: 'Event is already full' });
    }

    player.status = 'accepted';
    await event.save();

    const booking = await Booking.findById(event.booking);
    if (booking) {
      const alreadyOnBooking = booking.players.some(
        (p) => p.user?.toString() === playerId
      );
      if (!alreadyOnBooking) {
        booking.players.push({ user: playerId, status: 'accepted' });
        await booking.save();
      }
      await notificationService.sendInviteNotification(
        playerId,
        req.user.name,
        booking
      );
    }

    res.json({ success: true, message: 'Player request approved successfully!', event });
  } catch (err) {
    next(err);
  }
};

// @PATCH /api/events/:id/players/:playerId/reject — Host: Decline a player request
exports.rejectPlayerJoin = async (req, res, next) => {
  try {
    const { id, playerId } = req.params;
    const event = await eventService.findEventById(id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    // Verify organizer (host) permissions
    if (event.organizer._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized: Only the host organizer can reject players' });
    }

    const playerIndex = event.players.findIndex(p => p.user?._id?.toString() === playerId);
    if (playerIndex === -1) return res.status(404).json({ success: false, message: 'Player request not found' });

    event.players[playerIndex].status = 'declined';
    await event.save();

    res.json({ success: true, message: 'Player request declined successfully', event });
  } catch (err) {
    next(err);
  }
};
