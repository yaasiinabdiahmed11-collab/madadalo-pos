const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { getDb } = require('../db');

// Admin login
router.get('/admin/login', (req, res) => {
  res.render('admin/login');
});

router.post('/admin/login', async (req, res) => {
  const db = getDb();
  const { email, password } = req.body;
  const user = await db.collection('users').findOne({ email });
  if (!user) return res.render('admin/login', { error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.render('admin/login', { error: 'Invalid credentials' });

  // load role
  const role = await db.collection('roles').findOne({ _id: user.roleId });

  req.session.user = { id: user._id, name: user.name, email: user.email, roleName: role ? role.name : null, permissions: role ? role.permissions : [] };
  res.redirect('/admin/dashboard');
});

// Employee login
router.get('/employee/login', (req, res) => {
  res.render('employee/login');
});

router.post('/employee/login', async (req, res) => {
  const db = getDb();
  const { email, password } = req.body;
  const user = await db.collection('users').findOne({ email });
  if (!user) return res.render('employee/login', { error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.render('employee/login', { error: 'Invalid credentials' });
  const role = await db.collection('roles').findOne({ _id: user.roleId });
  req.session.user = { id: user._id, name: user.name, email: user.email, roleName: role ? role.name : null, permissions: role ? role.permissions : [] };
  res.redirect('/employee/dashboard');
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
