const express = require('express');
const canteenController = require('../controllers/canteenController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, canteenController.listCanteens);
router.post('/', requireAuth, requireRole('admin'), canteenController.createCanteen);
router.put('/:id', requireAuth, requireRole('admin'), canteenController.updateCanteen);

module.exports = router;
