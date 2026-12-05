const express = require('express');
const donationController = require('../controllers/donationController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, donationController.listDonations);
router.put('/:id/respond', requireAuth, requireRole('centre'), donationController.respondToDonation);
router.put(
  '/:id/pickup',
  requireAuth,
  requireRole('collection_staff', 'admin'),
  donationController.updatePickup
);

module.exports = router;
