const express = require('express');
const router = express.Router();
const {
  createBooking, verifyPayment, getMyBookings, getBookingById,
  cancelBooking, joinByInviteCode, getAllBookings, getRevenueStats,
  confirmBookingAdmin, updatePaymentStatusAdmin,
  updateBookingAdmin, deleteBookingAdmin, cancelRequest
} = require('../controllers/bookingController');
const { protect, adminOnly, hasPermission } = require('../middleware/auth');
const { validateCreateBooking, validateVerifyPayment } = require('../validators/bookingValidator');

router.post('/', protect, validateCreateBooking, createBooking);
router.post('/verify-payment', protect, validateVerifyPayment, verifyPayment);
router.get('/my', protect, getMyBookings);
router.get('/invite/:code', protect, joinByInviteCode);
// Admin
router.get('/revenue', protect, adminOnly, getRevenueStats);

router.patch('/:id/confirm', protect, hasPermission('manage_bookings'), confirmBookingAdmin);
router.patch('/:id/payment', protect, hasPermission('manage_bookings'), updatePaymentStatusAdmin);

router.get('/:id', protect, getBookingById);
router.patch('/:id', protect, hasPermission('manage_bookings'), updateBookingAdmin);
router.delete('/:id', protect, hasPermission('manage_bookings'), deleteBookingAdmin);
router.post('/:id/cancel', protect, cancelBooking);
router.post('/:id/cancel-request', protect, cancelRequest);
router.get('/', protect, adminOnly, getAllBookings);

module.exports = router;
