const Notification = require('../models/Notification');
const User = require('../models/User');

// ─── WhatsApp Business API ─────────────────────────────────────────────────
const sendWhatsApp = async (phone, message) => {
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !phone) return false;
  try {
    const fetch = (await import('node-fetch')).default;
    const res = await fetch(
      `${process.env.WHATSAPP_API_URL}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.startsWith('+') ? phone : `+91${phone}`,
          type: 'text',
          text: { body: message },
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
};

// ─── Firebase Cloud Messaging ─────────────────────────────────────────────
let firebaseAdmin;
const getFirebaseAdmin = async () => {
  if (firebaseAdmin) return firebaseAdmin;
  const admin = require('firebase-admin');
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      }),
    });
  }
  firebaseAdmin = admin;
  return admin;
};

const sendFCM = async (fcmToken, title, body, data = {}) => {
  if (!fcmToken || !process.env.FIREBASE_PROJECT_ID) return false;
  try {
    const admin = await getFirebaseAdmin();
    await admin.messaging().send({
      token: fcmToken,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    });
    return true;
  } catch {
    return false;
  }
};

// ─── Create & send notification ────────────────────────────────────────────
const createAndSend = async ({ recipientId, type, title, message, data }) => {
  try {
    const recipient = await User.findById(recipientId).select('phone fcmToken');
    const [waOk, fcmOk] = await Promise.all([
      sendWhatsApp(recipient?.phone, `*${title}*\n${message}`),
      sendFCM(recipient?.fcmToken, title, message, data),
    ]);

    await Notification.create({
      recipient: recipientId,
      type,
      title,
      message,
      data,
      sentViaWhatsapp: waOk,
      sentViaFCM: fcmOk,
    });
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};

// ─── Notification helpers ──────────────────────────────────────────────────
exports.sendBookingPendingApproval = async (booking, user) => {
  const dateStr = new Date(booking.date).toDateString();
  await createAndSend({
    recipientId: booking.bookedBy,
    type: 'booking_confirmed',
    title: '⏳ Booking Pending Approval',
    message: `Payment received for ${booking.sport?.replace('_', ' ')} on ${dateStr} at ${booking.startTime}. An admin will confirm your venue booking shortly.`,
    data: { bookingId: booking._id.toString() },
  });
};

exports.sendBookingConfirmation = async (booking, user) => {
  const dateStr = new Date(booking.date).toDateString();
  await createAndSend({
    recipientId: booking.bookedBy,
    type: 'booking_confirmed',
    title: '✅ Booking Confirmed!',
    message: `Your ${booking.sport.replace('_', ' ')} booking on ${dateStr} at ${booking.startTime} is confirmed. Invite code: ${booking.inviteCode}`,
    data: { bookingId: booking._id.toString() },
  });
};

exports.sendInviteNotification = async (recipientId, inviterName, booking) => {
  await createAndSend({
    recipientId,
    type: 'invite_received',
    title: `🎯 ${inviterName} invited you!`,
    message: `Join ${inviterName} for ${booking.sport.replace('_', ' ')} on ${new Date(booking.date).toDateString()} at ${booking.startTime}`,
    data: { bookingId: booking._id.toString(), inviteCode: booking.inviteCode },
  });
};

exports.sendMatchReminder = async (booking) => {
  await createAndSend({
    recipientId: booking.bookedBy,
    type: 'match_reminder',
    title: '⏰ Match in 1 hour!',
    message: `Your ${booking.sport.replace('_', ' ')} match starts at ${booking.startTime}. Get ready!`,
    data: { bookingId: booking._id.toString() },
  });
};

exports.sendRatingNotification = async (ratedUserId, raterName, score) => {
  await createAndSend({
    recipientId: ratedUserId,
    type: 'rating_received',
    title: '⭐ New Rating Received',
    message: `${raterName} rated you ${score}/5 after the match!`,
    data: { score: score.toString() },
  });
};
exports.findAllNotifications = async (recipientId, skip, limit) => {
  return await Notification.find({ recipient: recipientId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

exports.countNotifications = async (recipientId) => {
  return await Notification.countDocuments({ recipient: recipientId });
};

exports.countUnread = async (recipientId) => {
  return await Notification.countDocuments({ recipient: recipientId, isRead: false });
};

exports.markAsRead = async (id, recipientId) => {
  return await Notification.findOneAndUpdate(
    { _id: id, recipient: recipientId },
    { isRead: true },
    { new: true }
  );
};

exports.markAllAsRead = async (recipientId) => {
  return await Notification.updateMany(
    { recipient: recipientId, isRead: false },
    { isRead: true }
  );
};
