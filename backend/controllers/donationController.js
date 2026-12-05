const db = require('../../database/database');
const { sendSuccess, sendError } = require('../utils/response');
const { matchBestCentre } = require('../utils/matching');
const {
  VALID_DONATION_STATUSES,
  VALID_PICKUP_STATUSES,
  parsePositiveInt,
  parsePagination,
} = require('../utils/validation');

function listDonations(req, res, next) {
  try {
    const { limit, offset } = parsePagination(req.query);
    const { status, pickup_status, from, to } = req.query;

    if (status && !VALID_DONATION_STATUSES.includes(status)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid donation status filter.');
    }
    if (pickup_status && !VALID_PICKUP_STATUSES.includes(pickup_status)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid pickup status filter.');
    }

    const filters = {
      status,
      pickup_status,
      from,
      to,
      limit,
      offset,
    };

    if (req.user.role === 'canteen_staff') {
      filters.canteen_id = req.user.canteen_id;
    } else if (req.user.role === 'centre') {
      filters.centre_id = req.user.centre_id;
    } else if (req.user.role === 'collection_staff') {
      filters.status = 'Accepted';
    } else if (req.user.role === 'admin') {
      if (req.query.centre_id) {
        const cid = parsePositiveInt(req.query.centre_id);
        if (cid) filters.centre_id = cid;
      }
      if (req.query.canteen_id) {
        const cid = parsePositiveInt(req.query.canteen_id);
        if (cid) filters.canteen_id = cid;
      }
    }

    const result = db.listDonations(filters);
    return sendSuccess(res, {
      items: result.items,
      total: result.total,
      limit,
      offset,
    });
  } catch (err) {
    return next(err);
  }
}

function respondToDonation(req, res, next) {
  try {
    const donationId = parsePositiveInt(req.params.id);
    if (!donationId) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid donation ID.');
    }

    const existing = db.findDonationById(donationId);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Donation not found.');
    }

    if (req.user.centre_id !== existing.centre_id) {
      return sendError(
        res,
        403,
        'FORBIDDEN',
        'You can only respond to donations addressed to your centre.'
      );
    }

    const { response, reason } = req.body || {};
    if (response !== 'accept' && response !== 'reject') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Response must be "accept" or "reject".', {
        response: 'Must be "accept" or "reject".',
      });
    }

    if (reason !== undefined && reason !== null && String(reason).length > 300) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Rejection reason cannot exceed 300 characters.', {
        reason: 'Maximum 300 characters.',
      });
    }

    const result = db.respondToDonation({
      donation_id: donationId,
      response,
      reason,
      matchCentreFn: matchBestCentre,
    });

    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

function updatePickup(req, res, next) {
  try {
    const donationId = parsePositiveInt(req.params.id);
    if (!donationId) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid donation ID.');
    }

    const { pickup_status } = req.body || {};
    if (!VALID_PICKUP_STATUSES.includes(pickup_status)) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        `pickup_status must be one of: ${VALID_PICKUP_STATUSES.join(', ')}.`,
        { pickup_status: 'Invalid pickup status.' }
      );
    }

    const updated = db.updatePickupStatus({ donation_id: donationId, pickup_status });
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDonations,
  respondToDonation,
  updatePickup,
};
