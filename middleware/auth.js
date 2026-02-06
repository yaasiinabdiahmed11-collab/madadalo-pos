const { getDb } = require('../db');

function ensureLoggedIn(req, res, next) {
  if (!req.session.user) return res.redirect('/admin/login');
  next();
}

function requireRole(roleName) {
  return (req, res, next) => {
    if (!req.session.user || req.session.user.roleName !== roleName) return res.status(403).send('Forbidden');
    next();
  };
}

function checkPermission(permission) {
  return (req, res, next) => {
    if (!req.session.user || !Array.isArray(req.session.user.permissions) || !req.session.user.permissions.includes(permission)) {
      return res.status(403).send('Forbidden');
    }
    next();
  };
}

module.exports = { ensureLoggedIn, requireRole, checkPermission };
