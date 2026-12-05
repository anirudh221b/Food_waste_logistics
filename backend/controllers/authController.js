const bcrypt = require('bcryptjs');
const db = require('../../database/database');
const { sendSuccess, sendError } = require('../utils/response');
const { VALID_ROLES, isValidEmail, parsePositiveInt } = require('../utils/validation');

async function register(req, res, next) {
  try {
    const { name, email, password, role, canteen_id, centre_id } = req.body || {};
    const fields = {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      fields.name = 'Name must be between 2 and 100 characters.';
    }

    if (!isValidEmail(email)) {
      fields.email = 'Please provide a valid email address.';
    }

    if (typeof password !== 'string' || password.length < 8) {
      fields.password = 'Password must be at least 8 characters.';
    }

    if (!VALID_ROLES.includes(role)) {
      fields.role = `Role must be one of: ${VALID_ROLES.join(', ')}.`;
    }

    let resolvedCanteenId = null;
    let resolvedCentreId = null;

    if (role === 'canteen_staff') {
      if (canteen_id === undefined || canteen_id === null || canteen_id === '') {
        fields.canteen_id = 'Canteen is required for canteen staff.';
      } else {
        const parsed = parsePositiveInt(canteen_id);
        if (!parsed || !db.findCanteenById(parsed)) {
          fields.canteen_id = 'Selected canteen does not exist.';
        } else {
          resolvedCanteenId = parsed;
        }
      }
    }

    if (role === 'centre') {
      if (centre_id === undefined || centre_id === null || centre_id === '') {
        fields.centre_id = 'Distribution centre is required for centre staff.';
      } else {
        const parsed = parsePositiveInt(centre_id);
        if (!parsed || !db.findCentreById(parsed)) {
          fields.centre_id = 'Selected distribution centre does not exist.';
        } else {
          resolvedCentreId = parsed;
        }
      }
    }

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', fields);
    }

    const password_hash = await bcrypt.hash(password, 10);
    const created = db.createUser({
      name,
      email,
      password_hash,
      role,
      canteen_id: resolvedCanteenId,
      centre_id: resolvedCentreId,
    });

    return sendSuccess(res, created, 201);
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const fields = {};

    if (!isValidEmail(email)) {
      fields.email = 'Please enter a valid email address.';
    }
    if (typeof password !== 'string' || password.length === 0) {
      fields.password = 'Password is required.';
    }

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Email and password are required.', fields);
    }

    const user = db.findUserByEmail(email);
    if (!user) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.is_active !== 1) {
      return sendError(
        res,
        403,
        'ACCOUNT_DISABLED',
        'This account has been deactivated. Contact an administrator.'
      );
    }

    req.session.userId = user.user_id;

    return sendSuccess(res, {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role,
      canteen_id: user.canteen_id,
      centre_id: user.centre_id,
    });
  } catch (err) {
    return next(err);
  }
}

function logout(req, res) {
  if (!req.session) {
    return sendSuccess(res, { message: 'Logged out.' });
  }
  return req.session.destroy((err) => {
    if (err) {
      return sendError(res, 500, 'SERVER_ERROR', 'Could not clear session.');
    }
    res.clearCookie('connect.sid');
    return sendSuccess(res, { message: 'Logged out.' });
  });
}

function me(req, res) {
  const { user_id, name, email, role, canteen_id, centre_id } = req.user;
  return sendSuccess(res, { user_id, name, email, role, canteen_id, centre_id });
}

function options(req, res, next) {
  try {
    const canteens = db.listCanteens().map(({ canteen_id, canteen_name, location }) => ({
      canteen_id,
      canteen_name,
      location,
    }));
    const centres = db.listCentres().map(({ centre_id, centre_name, location }) => ({
      centre_id,
      centre_name,
      location,
    }));
    return sendSuccess(res, { canteens, centres });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  options,
};
