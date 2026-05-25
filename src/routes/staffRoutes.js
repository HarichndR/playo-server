const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const staffController = require('../controllers/staffController');

// All staff operations require a signed-in session and primary administrative privileges
router.use(protect);
router.use(adminOnly);

router.get('/', staffController.getStaffList);
router.post('/', staffController.upsertStaff);
router.post('/:id/reset-password', staffController.resetStaffPassword);
router.delete('/:id', staffController.deleteStaff);

module.exports = router;
