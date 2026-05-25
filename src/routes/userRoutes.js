const express = require('express');
const router = express.Router();
const {
  getProfile, updateProfile, getPublicProfile,
  getLeaderboard, ratePlayer, getAnalytics, getPendingRatings,
  getAllUsers, toggleUserActive, getUserStats, createUser,
  updateUserAdmin, deleteUserAdmin
} = require('../controllers/userController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.get('/leaderboard', getLeaderboard);
router.get('/analytics', protect, getAnalytics);
router.get('/pending-ratings', protect, getPendingRatings);
router.post('/rate/:userId', protect, ratePlayer);
// Admin
router.get('/stats', protect, adminOnly, getUserStats);
router.post('/', protect, adminOnly, createUser);

router.get('/:id', getPublicProfile);
router.get('/', protect, adminOnly, getAllUsers);
router.put('/:id', protect, adminOnly, updateUserAdmin);
router.delete('/:id', protect, adminOnly, deleteUserAdmin);
router.put('/:id/toggle-active', protect, adminOnly, toggleUserActive);

module.exports = router;
