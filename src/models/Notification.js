const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'booking_confirmed',
        'booking_cancelled',
        'invite_received',
        'invite_accepted',
        'invite_declined',
        'match_reminder',
        'rating_received',
        'payment_success',
        'payment_failed',
      ],
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed }, // extra context (bookingId, eventId etc.)
    isRead: { type: Boolean, default: false },
    sentViaWhatsapp: { type: Boolean, default: false },
    sentViaFCM: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
