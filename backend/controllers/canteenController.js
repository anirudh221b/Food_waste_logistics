const db = require('../../database/database');
const { sendSuccess, sendError } = require('../utils/response');
const { parsePositiveInt, validateCoordinates } = require('../utils/validation');

function listCanteens(req, res, next) {
  try {
    const items = db.listCanteens();
    return sendSuccess(res, { items });
  } catch (err) {
    return next(err);
  }
}

function createCanteen(req, res, next) {
  try {
    const { canteen_name, location, latitude, longitude, contact } = req.body || {};
    const fields = {};

    if (
      typeof canteen_name !== 'string' ||
      canteen_name.trim().length < 2 ||
      canteen_name.trim().length > 100
    ) {
      fields.canteen_name = 'Canteen name must be between 2 and 100 characters.';
    }

    if (
      typeof location !== 'string' ||
      location.trim().length < 2 ||
      location.trim().length > 200
    ) {
      fields.location = 'Location must be between 2 and 200 characters.';
    }

    if (contact !== undefined && contact !== null && contact !== '') {
      if (typeof contact !== 'string' || contact.trim().length < 5 || contact.trim().length > 50) {
        fields.contact = 'Contact must be between 5 and 50 characters.';
      }
    }

    const { lat, lon } = validateCoordinates(latitude, longitude, fields);

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid canteen details.', fields);
    }

    const created = db.createCanteen({
      canteen_name,
      location,
      latitude: lat,
      longitude: lon,
      contact: contact ? contact.trim() : null,
    });

    return sendSuccess(res, created, 201);
  } catch (err) {
    return next(err);
  }
}

function updateCanteen(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid canteen ID.');
    }

    const existing = db.findCanteenById(id);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Canteen not found.');
    }

    const { canteen_name, location, latitude, longitude, contact } = req.body || {};
    const fields = {};
    const updates = {};

    if (canteen_name !== undefined) {
      if (
        typeof canteen_name !== 'string' ||
        canteen_name.trim().length < 2 ||
        canteen_name.trim().length > 100
      ) {
        fields.canteen_name = 'Canteen name must be between 2 and 100 characters.';
      } else {
        updates.canteen_name = canteen_name.trim();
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
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid canteen details.', fields);
    }

    const updated = db.updateCanteen(id, updates);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCanteens,
  createCanteen,
  updateCanteen,
};
