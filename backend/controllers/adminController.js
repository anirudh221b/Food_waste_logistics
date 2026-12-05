const db = require('../../database/database');
const { sendSuccess, sendError } = require('../utils/response');
const { VALID_ROLES, parsePositiveInt, parsePagination } = require('../utils/validation');

function listUsers(req, res, next) {
  try {
    const { limit, offset } = parsePagination(req.query);
    const { role, is_active } = req.query;

    if (role && !VALID_ROLES.includes(role)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid role filter.');
    }

    const result = db.listUsers({ role, is_active, limit, offset });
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

function updateUser(req, res, next) {
  try {
    const userId = parsePositiveInt(req.params.id);
    if (!userId) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid user ID.');
    }

    const existing = db.findUserById(userId);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'User not found.');
    }

    const { name, role, canteen_id, centre_id, is_active } = req.body || {};
    const fields = {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
        fields.name = 'Name must be between 2 and 100 characters.';
      } else {
        updates.name = name.trim();
      }
    }

    if (role !== undefined) {
      if (!VALID_ROLES.includes(role)) {
        fields.role = `Role must be one of: ${VALID_ROLES.join(', ')}.`;
      } else {
        updates.role = role;
      }
    }

    if (canteen_id !== undefined) {
      if (canteen_id === null || canteen_id === '') {
        updates.canteen_id = null;
      } else {
        const parsed = parsePositiveInt(canteen_id);
        if (!parsed || !db.findCanteenById(parsed)) {
          fields.canteen_id = 'Canteen does not exist.';
        } else {
          updates.canteen_id = parsed;
        }
      }
    }

    if (centre_id !== undefined) {
      if (centre_id === null || centre_id === '') {
        updates.centre_id = null;
      } else {
        const parsed = parsePositiveInt(centre_id);
        if (!parsed || !db.findCentreById(parsed)) {
          fields.centre_id = 'Distribution centre does not exist.';
        } else {
          updates.centre_id = parsed;
        }
      }
    }

    if (is_active !== undefined) {
      if (is_active !== 0 && is_active !== 1 && is_active !== '0' && is_active !== '1') {
        fields.is_active = 'is_active must be 0 or 1.';
      } else {
        updates.is_active = Number(is_active);
      }
    }

    if (Object.keys(fields).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid user update payload.', fields);
    }

    // Prevent demoting or deactivating the last active admin
    const willBeAdmin = (updates.role ?? existing.role) === 'admin';
    const willBeActive = (updates.is_active ?? existing.is_active) === 1;
    if (existing.role === 'admin' && existing.is_active === 1 && (!willBeAdmin || !willBeActive)) {
      if (db.countActiveAdmins() <= 1) {
        return sendError(
          res,
          409,
          'LAST_ADMIN',
          'Cannot demote or deactivate the last active administrator.'
        );
      }
    }

    const updated = db.updateUser(userId, updates);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
}

function deactivateUser(req, res, next) {
  try {
    const userId = parsePositiveInt(req.params.id);
    if (!userId) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid user ID.');
    }

    if (userId === req.user.user_id) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'You cannot deactivate your own account.');
    }

    const existing = db.findUserById(userId);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'User not found.');
    }

    if (existing.role === 'admin' && existing.is_active === 1 && db.countActiveAdmins() <= 1) {
      return sendError(
        res,
        409,
        'LAST_ADMIN',
        'Cannot deactivate the last active administrator.'
      );
    }

    const updated = db.updateUser(userId, { is_active: 0 });
    return sendSuccess(res, { user_id: updated.user_id, is_active: updated.is_active });
  } catch (err) {
    return next(err);
  }
}

function getSettings(req, res, next) {
  try {
    const portionSize = Number(db.getSetting('portion_size_kg') ?? 0.25);
    return sendSuccess(res, { portion_size_kg: portionSize });
  } catch (err) {
    return next(err);
  }
}

function updateSettings(req, res, next) {
  try {
    const { portion_size_kg } = req.body || {};
    const parsed = Number(portion_size_kg);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'portion_size_kg must be greater than 0.', {
        portion_size_kg: 'Must be greater than 0.',
      });
    }
    const saved = db.setSetting('portion_size_kg', parsed);
    return sendSuccess(res, { portion_size_kg: Number(saved.value), updated_at: saved.updated_at });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  updateUser,
  deactivateUser,
  getSettings,
  updateSettings,
};
