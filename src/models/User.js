const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    avatar: { type: String, default: '' },
    bio: { type: String, default: '', maxlength: 200 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },

    // Skill & Rating
    skillLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'pro'],
      default: 'beginner',
    },
    sports: [{ type: String }],
    rating: {
      overall: { type: Number, default: 0, min: 0, max: 5 },
      totalRatings: { type: Number, default: 0 },
      pickleball: { type: Number, default: 0 },
      badminton: { type: Number, default: 0 },
      box_cricket: { type: Number, default: 0 },
      volleyball: { type: Number, default: 0 },
    },

    // Stats
    stats: {
      totalMatches: { type: Number, default: 0 },
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      totalHoursPlayed: { type: Number, default: 0 },
    },

    // Social
    favouriteVenues: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Venue' }],
    fcmToken: { type: String, default: '' }, // Firebase push token

    // Auth
    refreshToken: { type: String, select: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hash password before save
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare passwords
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
