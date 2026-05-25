const express = require('express');
const router = express.Router();
const {
  getVenues, getVenueById, createVenue, updateVenue, deleteVenue,
  addReview, toggleFavourite, getFavourites, getAvailableSlots, getVenueStats
} = require('../controllers/venueController');
const { protect, adminOnly, optionalAuth } = require('../middleware/auth');

// Admin-only routes
router.get('/stats', protect, adminOnly, getVenueStats);

// Public routes
router.get('/', optionalAuth, getVenues);
router.get('/favourites', protect, getFavourites);
router.get('/:id', optionalAuth, getVenueById);
router.get('/:id/slots', getAvailableSlots);

// Auth routes
router.post('/:id/reviews', protect, addReview);
router.post('/:id/favourite', protect, toggleFavourite);

// Admin-only routes
router.post('/', protect, adminOnly, createVenue);
router.put('/:id', protect, adminOnly, updateVenue);
router.delete('/:id', protect, adminOnly, deleteVenue);

module.exports = router;
