const express = require('express');
const router = express.Router();
const { getGalleryItems, createGalleryItem, deleteGalleryItem } = require('../controllers/galleryController');
const { protect, hasPermission } = require('../middleware/auth');

// Public route to browse gallery
router.get('/', getGalleryItems);

// Protected staff/admin actions
router.post('/', protect, hasPermission('manage_venues'), createGalleryItem);
router.delete('/:id', protect, hasPermission('manage_venues'), deleteGalleryItem);

module.exports = router;
