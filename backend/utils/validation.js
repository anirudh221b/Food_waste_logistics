const VALID_ROLES = ['canteen_staff', 'centre', 'collection_staff', 'admin'];
const VALID_DONATION_STATUSES = ['Pending', 'Accepted', 'Rejected'];
const VALID_PICKUP_STATUSES = ['Pending', 'Scheduled', 'Collected', 'Completed'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim());
}

function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function parsePagination(query) {
  let limit = Number(query.limit ?? 50);
  let offset = Number(query.offset ?? 0);
  if (!Number.isInteger(limit) || limit < 1) limit = 50;
  if (limit > 200) limit = 200;
  if (!Number.isInteger(offset) || offset < 0) offset = 0;
  return { limit, offset };
}

function validateCoordinates(latitude, longitude, fields) {
  let lat = null;
  let lon = null;

  if (latitude !== undefined && latitude !== null && latitude !== '') {
    const parsedLat = Number(latitude);
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      fields.latitude = 'Latitude must be between -90 and 90.';
    } else {
      lat = parsedLat;
    }
  }

  if (longitude !== undefined && longitude !== null && longitude !== '') {
    const parsedLon = Number(longitude);
    if (!Number.isFinite(parsedLon) || parsedLon < -180 || parsedLon > 180) {
      fields.longitude = 'Longitude must be between -180 and 180.';
    } else {
      lon = parsedLon;
    }
  }

  return { lat, lon };
}

module.exports = {
  VALID_ROLES,
  VALID_DONATION_STATUSES,
  VALID_PICKUP_STATUSES,
  isValidEmail,
  parsePositiveInt,
  parsePagination,
  validateCoordinates,
};
