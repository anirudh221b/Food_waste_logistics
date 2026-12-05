const db = require('../../database/database');
const { sendSuccess, sendError } = require('../utils/response');
const { computeDistanceKm } = require('../utils/matching');
const { parsePositiveInt, validateCoordinates } = require('../utils/validation');

function listCentres(req, res, next) {
  try {
    const minCapacityRaw = req.query.min_capacity;
    let min_capacity;
    if (minCapacityRaw !== undefined && minCapacityRaw !== '') {
      const parsed = Number(minCapacityRaw);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'min_capacity must be a non-negative integer.');
      }
      min_capacity = parsed;
    }

    let items = db.listCentres({ min_capacity });

    if (req.query.from_canteen_id) {
      const canteenId = parsePositiveInt(req.query.from_canteen_id);
      const canteen = canteenId ? db.findCanteenById(canteenId) : null;
      items = items.map((centre) => ({
        ...centre,
        distance_km: canteen ? computeDistanceKm(canteen, centre) : null,
      }));
    }

    return sendSuccess(res, { items });
  } catch (err) {
    return next(err);
  }
}

function createCentre(req, res, next) {
  try {
    const { centre_name, location, latitude, longitude, capacity, contact } = req.body || {};
    const fields = {};

    if (
      typeof centre_name !== 'string' ||
      centre_name.trim().length < 2 ||
      centre_name.trim().length > 120
    ) {
      fields.centre_name = 'Centre name must be between 2 and 120 characters.';
    }

    if (
      typeof location !== 'string' ||
      location.trim().length < 2 ||
      location.trim().length > 200
    ) {
      fields.location = 'Location must be between 2 and 200 characters.';
    }

    const parsedCap = Number(capacity);
    if (!Number.isInteger(parsedCap) || parsedCap < 0) {
      fields.capacity = 'Capacity must be a whole number >= 0.';
    }

    if (contact !== undefined && contact !== null && contact !== '') {
      if (typeof contact !== 'string' || contact.trim().length < 5 || contact.trim().length > 50) {
        fields.contact = 'Contact must be between 5 and 50 characters.';
      }
    }

    const { lat, lon } = validateCoordinates(latitude, longitude, fields);

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid distribution centre details.', fields);
    }

    const created = db.createCentre({
      centre_name,
      location,
      latitude: lat,
      longitude: lon,
      capacity: parsedCap,
      contact: contact ? contact.trim() : null,
    });

    return sendSuccess(res, created, 201);
  } catch (err) {
    return next(err);
  }
}

function updateCentre(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid centre ID.');
    }

    if (req.user.role === 'centre' && req.user.centre_id !== id) {
      return sendError(res, 403, 'FORBIDDEN', 'You can only update your own distribution centre.');
    }

    const existing = db.findCentreById(id);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Distribution centre not found.');
    }

    const { centre_name, location, latitude, longitude, capacity, contact } = req.body || {};
    const fields = {};
    const updates = {};

    if (centre_name !== undefined) {
      if (
        typeof centre_name !== 'string' ||
        centre_name.trim().length < 2 ||
        centre_name.trim().length > 120
      ) {
        fields.centre_name = 'Centre name must be between 2 and 120 characters.';
      } else {
        updates.centre_name = centre_name.trim();
      }
    }

    if (location !== undefined) {
      if (
        typeof location !== 'string' ||
        location.trim().length < 2 ||
        location.trim().length > 200
      ) {
        fields.location = 'Location must be between 2 and 200 characters.';
      } else {
        updates.location = location.trim();
      }
    }

    if (capacity !== undefined) {
      const parsedCap = Number(capacity);
      if (!Number.isInteger(parsedCap) || parsedCap < 0) {
        fields.capacity = 'Capacity must be a whole number >= 0.';
      } else {
        updates.capacity = parsedCap;
      }
    }

    if (latitude !== undefined || longitude !== undefined) {
      const { lat, lon } = validateCoordinates(latitude, longitude, fields);
      if (latitude !== undefined) updates.latitude = lat;
      if (longitude !== undefined) updates.longitude = lon;
    }

    if (contact !== undefined) {
      if (contact === null || contact === '') {
        updates.contact = null;
      } else if (
        typeof contact !== 'string' ||
        contact.trim().length < 5 ||
        contact.trim().length > 50
      ) {
        fields.contact = 'Contact must be between 5 and 50 characters.';
      } else {
        updates.contact = contact.trim();
      }
    }

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid centre details.', fields);
    }

    const updated = db.updateCentre(id, updates);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCentres,
  createCentre,
  updateCentre,
};
