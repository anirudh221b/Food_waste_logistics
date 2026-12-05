const db = require('../../database/database');
const { sendError } = require('../utils/response');

function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return sendError(res, 401, 'UNAUTHENTICATED', 'Authentication required. Please log in.');
  }

  const user = db.findUserById(req.session.userId);
  if (!user) {
    req.session.destroy(() => {});
    return sendError(res, 401, 'UNAUTHENTICATED', 'Session is no longer valid.');
  }

  if (user.is_active !== 1) {
    req.session.destroy(() => {});
    return sendError(res, 403, 'ACCOUNT_DISABLED', 'Your account has been deactivated.');
  }

  req.user = user;
  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'UNAUTHENTICATED', 'Authentication required.');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action.'
      );
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
