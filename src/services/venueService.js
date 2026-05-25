const Venue = require('../models/Venue');
const City = require('../models/City');

// Shared populate config — always populate city name + state
const CITY_POPULATE = { path: 'location.city', select: 'name state country image' };

const VENUE_LIST_SELECT = 'name description images location sports courts amenities timings rating totalReviews isFeatured';

const getSortStage = (sort) => {
  switch (sort) {
    case 'price-asc':
      return { minPrice: 1, isFeatured: -1 };
    case 'price-desc':
      return { minPrice: -1, isFeatured: -1 };
    case 'rating':
      return { rating: -1, isFeatured: -1 };
    default:
      return { isFeatured: -1, rating: -1 };
  }
};

exports.findAllVenues = async (filters, skip, limit, sort = '') => {
  const sortStage = getSortStage(sort);

  if (sort === 'price-asc' || sort === 'price-desc') {
    const pipeline = [
      { $match: filters },
      { $addFields: { minPrice: { $min: '$courts.pricePerHour' } } },
      { $sort: sortStage },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: 'cities', localField: 'location.city', foreignField: '_id', as: 'cityDoc' } },
      { $addFields: { 'location.city': { $arrayElemAt: ['$cityDoc', 0] } } },
      { $project: { cityDoc: 0 } },
    ];
    const venues = await Venue.aggregate(pipeline);
    return venues.map((v) => {
      if (v.location?.city?._id) {
        v.location.city = {
          _id: v.location.city._id,
          name: v.location.city.name,
          state: v.location.city.state,
          country: v.location.city.country,
        };
      }
      return v;
    });
  }

  return await Venue.find(filters)
    .select(VENUE_LIST_SELECT)
    .populate(CITY_POPULATE)
    .skip(skip)
    .limit(limit)
    .sort(sortStage);
};

exports.countVenues = async (filters) => {
  return await Venue.countDocuments(filters);
};

exports.findVenueById = async (id) => {
  return await Venue.findById(id)
    .populate('adminId', 'name avatar')
    .populate(CITY_POPULATE)
    .populate('reviews.user', 'name avatar skillLevel');
};

exports.createVenue = async (venueData) => {
  return await Venue.create(venueData);
};

exports.updateVenue = async (id, venueData) => {
  return await Venue.findByIdAndUpdate(id, venueData, { new: true, runValidators: true })
    .populate(CITY_POPULATE);
};

exports.deactivateVenue = async (id) => {
  return await Venue.findByIdAndUpdate(id, { isActive: false });
};

exports.getAvailableSlots = async (venueId, courtId, date) => {
  const Booking = require('../models/Booking');
  const venue = await Venue.findById(venueId).select('timings courts');
  if (!venue) return null;

  const court = venue.courts.id(courtId);
  if (!court) return null;

  const bookings = await Booking.find({
    venue: venueId,
    'court.courtId': courtId,
    date: new Date(date),
    status: { $in: ['pending', 'confirmed'] },
  }).select('startTime endTime');

  const [openH] = venue.timings.open.split(':').map(Number);
  const [closeH] = venue.timings.close.split(':').map(Number);
  const slots = [];
  for (let h = openH; h < closeH; h++) {
    const start = `${String(h).padStart(2, '0')}:00`;
    const end = `${String(h + 1).padStart(2, '0')}:00`;
    const booked = bookings.some((b) => b.startTime <= start && b.endTime > start);
    slots.push({ start, end, available: !booked });
  }

  return { slots, court: { name: court.name, pricePerHour: court.pricePerHour } };
};

exports.addReview = async (venueId, userId, rating, comment) => {
  const venue = await Venue.findById(venueId);
  if (!venue) return null;

  const alreadyReviewed = venue.reviews.find((r) => r.user.toString() === userId.toString());
  if (alreadyReviewed) {
    alreadyReviewed.rating = rating;
    alreadyReviewed.comment = comment;
  } else {
    venue.reviews.push({ user: userId, rating, comment });
  }

  venue.updateRating();
  await venue.save();
  return venue;
};

exports.findFavouriteVenues = async (userId) => {
  const User = require('../models/User');
  const user = await User.findById(userId).populate({
    path: 'favouriteVenues',
    select: 'name images location sports rating timings courts',
    match: { isActive: true },
    populate: CITY_POPULATE,
  });
  return user.favouriteVenues;
};

exports.toggleFavourite = async (userId, venueId) => {
  const User = require('../models/User');
  const user = await User.findById(userId);
  const idx = user.favouriteVenues.indexOf(venueId);
  if (idx > -1) {
    user.favouriteVenues.splice(idx, 1);
  } else {
    user.favouriteVenues.push(venueId);
  }
  await user.save({ validateBeforeSave: false });
  return idx === -1; // isFavourite
};

// Helper: resolve city name → City ObjectId
exports.resolveCityId = async (cityNameOrId) => {
  if (!cityNameOrId) return null;
  // If already a valid ObjectId, return as-is
  const mongoose = require('mongoose');
  if (mongoose.Types.ObjectId.isValid(cityNameOrId)) return cityNameOrId;
  // Otherwise look up by name (case-insensitive)
  const city = await City.findOne({ name: new RegExp(`^${cityNameOrId}$`, 'i') });
  return city ? city._id : null;
};
