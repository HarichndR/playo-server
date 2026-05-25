const express = require('express');
const router = express.Router();
const { getEvents, getEventById, joinEvent, getMyEvents, getShareInfo, createEvent, approvePlayerJoin, rejectPlayerJoin } = require('../controllers/eventController');
const { protect, optionalAuth } = require('../middleware/auth');
const { validateEvent } = require('../validators/eventValidator');

router.get('/', optionalAuth, getEvents);
router.get('/my', protect, getMyEvents);
router.get('/:id', optionalAuth, getEventById);
router.get('/:id/share', optionalAuth, getShareInfo);
router.post('/', protect, validateEvent, createEvent);
router.post('/:id/join', protect, joinEvent);

router.patch('/:id/players/:playerId/approve', protect, approvePlayerJoin);
router.patch('/:id/players/:playerId/reject', protect, rejectPlayerJoin);

module.exports = router;
