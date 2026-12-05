const express = require('express');
const centreController = require('../controllers/centreController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, centreController.listCentres);
router.post('/', requireAuth, requireRole('admin'), centreController.createCentre);
router.put('/:id', requireAuth, requireRole('admin', 'centre'), centreController.updateCentre);

module.exports = router;
