const mongoose = require('mongoose');

const courtSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sport: {
    type: String,
    required: true,
  },
  maxPlayers: { type: Number },
  pricePerHour: { type: Number, required: true },
  minDuration: { type: Number, default: 1 }, // hours
  maxDuration: { type: Number, default: 4 }, // hours
  isActive: { type: Boolean, default: true },
});

// Sport default player limits
courtSchema.pre('save', async function () {
  const playerLimits = {
    pickleball: 6,
    badminton: 6,
    box_cricket: 12,
    volleyball: 12,
  };
  if (!this.maxPlayers) {
    this.maxPlayers = playerLimits[this.sport] || 6;
  }
});

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true },
  },
  { timestamps: true }
);

const venueSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    images: [{ type: String }],
    location: {
      address: { type: String, required: true },
      city: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'City',
        required: true,
      },
      state: { type: String, default: 'Maharashtra' },
      pincode: { type: String },
      lat: { type: Number },
      lng: { type: Number },
    },
    sports: [
      {
        type: String,
      },
    ],
    courts: [courtSchema],
    amenities: [{ type: String }], // e.g. Parking, Changing Room, Cafeteria, etc.
    timings: {
      open: { type: String, default: '06:00' },  // HH:MM
      close: { type: String, default: '22:00' }, // HH:MM
      daysOpen: [{ type: String }], // ['Monday', 'Tuesday', ...]
    },
    about: { type: String },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 },
    reviews: [reviewSchema],
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Update rating on review add
venueSchema.methods.updateRating = function () {
  if (this.reviews.length === 0) {
    this.rating = 0;
    this.totalReviews = 0;
  } else {
    const total = this.reviews.reduce((sum, r) => sum + r.rating, 0);
    this.rating = Math.round((total / this.reviews.length) * 10) / 10;
    this.totalReviews = this.reviews.length;
  }
};

// Full-text search index (city excluded — now an ObjectId ref)
venueSchema.index({ name: 'text', description: 'text' });
venueSchema.index({ 'location.lat': 1, 'location.lng': 1 });
venueSchema.index({ 'location.city': 1, isActive: 1 });
venueSchema.index({ sports: 1, isActive: 1 });


module.exports = mongoose.model('Venue', venueSchema);
