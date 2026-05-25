const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    venue: { type: mongoose.Schema.Types.ObjectId, ref: 'Venue', required: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sport: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String },
    date: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    maxPlayers: { type: Number, required: true },
    players: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: { type: String, enum: ['invited', 'accepted', 'declined', 'pending_host_approval'], default: 'invited' },
      },
    ],
    inviteCode: { type: String },
    isPublic: { type: Boolean, default: true },
    status: { type: String, enum: ['upcoming', 'live', 'completed', 'cancelled'], default: 'upcoming' },
    location: {
      city: { type: mongoose.Schema.Types.ObjectId, ref: 'City', required: true },
    },

    // Post-match ratings
    ratings: [
      {
        rater: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        rated: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        score: { type: Number, min: 1, max: 5 },
        comment: { type: String },
        perceivedSkill: {
          type: String,
          enum: ['beginner', 'intermediate', 'advanced', 'pro'],
        },
      },
    ],
  },
  { timestamps: true }
);

eventSchema.index({ 'location.city': 1, status: 1 });
eventSchema.index({ date: 1, status: 1 });
eventSchema.index({ organizer: 1 });

module.exports = mongoose.model('Event', eventSchema);
