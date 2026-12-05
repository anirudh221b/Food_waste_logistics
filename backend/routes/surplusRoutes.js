const express = require('express');
const surplusController = require('../controllers/surplusController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/', requireAuth, requireRole('canteen_staff'), surplusController.submitSurplus);
router.get('/', requireAuth, requireRole('canteen_staff', 'admin'), surplusController.listSurplus);

module.exports = router;
