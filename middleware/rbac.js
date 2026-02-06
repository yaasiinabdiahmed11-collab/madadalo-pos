const { getDb } = require('../db');

function requireRole(roleName) {
  return async (req, res, next) => {
    const user = req.session.user;
    if (!user) return res.redirect('/login');
    if (user.roleName === roleName) return next();
    // fallback: check role document
    const db = getDb();
    const role = await db.collection('roles').findOne({ _id: user.roleId });
    if (role && role.name === roleName) return next();
    return res.status(403).send('Forbidden - insufficient role');
  };
}

function checkPermission(permission) {
  return async (req, res, next) => {
    const user = req.session.user;
    if (!user) return res.redirect('/login');
    // quick check if session has permissions
    if (user.permissions && user.permissions.includes(permission)) return next();
    // otherwise check role document
    const db = getDb();
    const role = await db.collection('roles').findOne({ _id: user.roleId });
    if (role && role.permissions && role.permissions.includes(permission)) return next();
    // Also check role-permission mapping collection if present
    const rp = await db.collection('role_permissions').findOne({ roleId: role ? role._id : null, permissionName: permission });
    if (rp) return next();
    return res.status(403).send('Forbidden - missing permission');
  };
}

module.exports = { requireRole, checkPermission };
