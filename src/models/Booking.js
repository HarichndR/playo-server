const mongoose = require('mongoose');
const crypto = require('crypto');

// Sport-specific booking rules - now managed via Sport model
// Default fallbacks used if model is not loaded
const DEFAULT_RULES = {
  maxPlayers: 6, minHours: 1, maxHours: 4 
};

const playerSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String },
  status: { type: String, enum: ['invited', 'accepted', 'declined'], default: 'invited' },
});

const bookingSchema = new mongoose.Schema(
  {
    venue: { type: mongoose.Schema.Types.ObjectId, ref: 'Venue', required: true },
    court: {
      courtId: { type: mongoose.Schema.Types.ObjectId, required: true },
      name: { type: String },
      sport: { type: String },
    },
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sport: {
      type: String,
      required: true,
    },
    date: { type: Date, required: true },
    startTime: { type: String, required: true }, // HH:MM
    endTime: { type: String, required: true },   // HH:MM
    duration: { type: Number, required: true },   // hours

    players: [playerSchema],
    maxPlayers: { type: Number },

    // Pricing
    pricePerHour: { type: Number, required: true },
    totalAmount: { type: Number, required: true },

    // Payment
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },

    // Status
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
    },

    // Event & Invite
    inviteCode: { type: String, unique: true, sparse: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },

    notes: { type: String },
  },
  { timestamps: true }
);

// Auto-set maxPlayers and generate invite code
bookingSchema.pre('save', function () {
  if (!this.maxPlayers) {
    this.maxPlayers = 6; // Default, should be set by controller from Sport model
  }
  if (!this.inviteCode) {
    this.inviteCode = crypto.randomBytes(6).toString('hex').toUpperCase();
  }
});

bookingSchema.index({ venue: 1, date: 1, 'court.courtId': 1 });
bookingSchema.index({ bookedBy: 1, status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
