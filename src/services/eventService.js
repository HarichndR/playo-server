const Event = require('../models/Event');

exports.findAllEvents = async (filter, sort, skip, limit) => {
  return await Event.find(filter)
    .populate('venue', 'name images location')
    .populate('organizer', 'name avatar skillLevel')
    .populate('players.user', 'name avatar')
    .sort(sort)
    .skip(skip)
    .limit(limit);
};

exports.countEvents = async (filter) => {
  return await Event.countDocuments(filter);
};

exports.findEventById = async (id) => {
  return await Event.findById(id)
    .populate('venue', 'name images location amenities timings')
    .populate('organizer', 'name avatar skillLevel phone')
    .populate('booking', 'inviteCode status date startTime endTime')
    .populate('players.user', 'name avatar skillLevel');
};

exports.createEvent = async (eventData) => {
  return await Event.create(eventData);
};

exports.updateEvent = async (id, updateData) => {
  return await Event.findByIdAndUpdate(id, updateData, { new: true });
};
