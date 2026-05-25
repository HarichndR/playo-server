const venueService = require('../services/venueService');
const City = require('../models/City');
const Venue = require('../models/Venue');

// @GET /api/venues — Public browse with filters
exports.getVenues = async (req, res, next) => {
  try {
    const { sport, city, minPrice, maxPrice, rating, search, sort, page = 1, limit = 12 } = req.query;

    const filter = { isActive: true };
    if (sport) filter.sports = sport;
    if (rating) filter.rating = { $gte: parseFloat(rating) };

    // Resolve city name → ObjectId for proper reference filter
    if (city) {
      const cityDoc = await City.findOne({ name: new RegExp(`^${city}$`, 'i') });
      if (cityDoc) {
        filter['location.city'] = cityDoc._id;
      } else {
        // City not in DB — return empty result
        return res.json({ success: true, venues: [], pagination: { total: 0, page: 1, limit: parseInt(limit), pages: 0 } });
      }
    }

    if (search) {
      // Find cities matching search to include in venue filter
      const matchingCities = await City.find({ name: new RegExp(search, 'i') }).select('_id');
      const cityIds = matchingCities.map(c => c._id);

      filter.$or = [
        { name: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') },
        { 'location.city': { $in: cityIds } }
      ];
    }
    if (minPrice || maxPrice) {
      filter['courts.pricePerHour'] = {};
      if (minPrice) filter['courts.pricePerHour'].$gte = parseFloat(minPrice);
      if (maxPrice) filter['courts.pricePerHour'].$lte = parseFloat(maxPrice);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [venues, total] = await Promise.all([
      venueService.findAllVenues(filter, skip, parseInt(limit), sort),
      venueService.countVenues(filter),
    ]);

    res.json({
      success: true,
      venues,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// @GET /api/venues/:id — Venue detail
exports.getVenueById = async (req, res, next) => {
  try {
    const venue = await venueService.findVenueById(req.params.id);
    if (!venue || !venue.isActive) {
      return res.status(404).json({ success: false, message: 'Venue not found' });
    }
    res.json({ success: true, venue });
  } catch (err) {
    next(err);
  }
};

// @POST /api/venues — Admin create venue
exports.createVenue = async (req, res, next) => {
  try {
    const body = { ...req.body, adminId: req.user._id };

    // Validate & resolve city → ObjectId
    if (body.location && body.location.city) {
      const cityId = await venueService.resolveCityId(body.location.city);
      if (!cityId) {
        return res.status(400).json({
          success: false,
          message: `City "${body.location.city}" does not exist. Please add it from the City Manager first.`,
        });
      }
      body.location.city = cityId;
    }

    const venue = await venueService.createVenue(body);
    res.status(201).json({ success: true, message: 'Venue created successfully', venue });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/venues/:id — Admin update venue
exports.updateVenue = async (req, res, next) => {
  try {
    const body = { ...req.body };

    // If city is being updated, resolve it to an ObjectId
    if (body.location && body.location.city) {
      const cityId = await venueService.resolveCityId(body.location.city);
      if (!cityId) {
        return res.status(400).json({
          success: false,
          message: `City "${body.location.city}" does not exist. Please add it from the City Manager first.`,
        });
      }
      body.location.city = cityId;
    }

    const venue = await venueService.updateVenue(req.params.id, body);
    if (!venue) return res.status(404).json({ success: false, message: 'Venue not found' });
    res.json({ success: true, venue });
  } catch (err) {
    next(err);
  }
};

// @DELETE /api/venues/:id — Admin deactivate venue
exports.deleteVenue = async (req, res, next) => {
  try {
    await venueService.deactivateVenue(req.params.id);
    res.json({ success: true, message: 'Venue deactivated' });
  } catch (err) {
    next(err);
  }
};

// @POST /api/venues/:id/reviews — Add review
exports.addReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const venue = await venueService.addReview(req.params.id, req.user._id, rating, comment);
    if (!venue) return res.status(404).json({ success: false, message: 'Venue not found' });
    res.json({ success: true, message: 'Review added', rating: venue.rating });
  } catch (err) {
    next(err);
  }
};

// @POST /api/venues/:id/favourite — Toggle favourite
exports.toggleFavourite = async (req, res, next) => {
  try {
    const isFav = await venueService.toggleFavourite(req.user._id, req.params.id);
    res.json({ success: true, isFavourite: isFav });
  } catch (err) {
    next(err);
  }
};

// @GET /api/venues/favourites — Get user's favourite venues
exports.getFavourites = async (req, res, next) => {
  try {
    const venues = await venueService.findFavouriteVenues(req.user._id);
    res.json({ success: true, venues });
  } catch (err) {
    next(err);
  }
};

// @GET /api/venues/:id/slots — Available slots for a date
exports.getAvailableSlots = async (req, res, next) => {
  try {
    const { date, courtId } = req.query;
    const result = await venueService.getAvailableSlots(req.params.id, courtId, date);
    if (!result) return res.status(404).json({ success: false, message: 'Venue or Court not found' });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

// @GET /api/venues/stats — Admin: venue usage stats
exports.getVenueStats = async (req, res, next) => {
  try {
    const stats = await Venue.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, total: { $sum: 1 }, avgRating: { $avg: '$rating' } } }
    ]);
    res.json({ success: true, stats: stats[0] || { total: 0, avgRating: 0 } });
  } catch (err) {
    next(err);
  }
};
