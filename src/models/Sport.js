const mongoose = require('mongoose');

const sportSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      // e.g. 'pickleball', 'badminton', 'box_cricket', 'volleyball'
    },
    name: { type: String, required: true, trim: true },
    emoji: { type: String, default: '🏅' },
    description: { type: String },
    image: { type: String }, // hero image URL
    coverImage: { type: String }, // card cover image URL

    // Player configuration
    minPlayers: { type: Number, required: true, default: 2 },
    maxPlayers: { type: Number, required: true, default: 6 },

    // Booking rules
    minDuration: { type: Number, default: 1 }, // hours
    maxDuration: { type: Number, default: 4 }, // hours

    // Court / surface type hint for admin
    courtType: {
      type: String,
      enum: ['indoor', 'outdoor', 'both'],
      default: 'both',
    },

    // Display
    accentColor: { type: String, default: '#2563EB' }, // used for UI theming
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 99 }, // display order
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sport', sportSchema);
