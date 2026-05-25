const express = require('express');
const router = express.Router();
const miscController = require('../controllers/miscController');

router.get('/stats', miscController.getPlatformStats);
router.get('/sports', miscController.getSports);
router.post('/upload', miscController.uploadImage);

module.exports = router;
