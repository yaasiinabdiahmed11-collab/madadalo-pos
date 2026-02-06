const express = require('express');
const router = express.Router();
const { ensureLoggedIn } = require('../../middleware/auth');
const { checkPermission } = require('../../middleware/rbac');
const { getDb } = require('../../db');
const { ObjectId } = require('mongodb');

// List roles
router.get('/', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const roles = await db.collection('roles').find().toArray();
  res.render('admin/roles', { roles });
});

router.get('/create', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), (req, res) => {
  res.render('admin/role-edit', { role: null, allPermissions: [] });
});

// create
router.post('/create', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const { name, permissions = [] } = req.body;
  const db = getDb();
  const perms = Array.isArray(permissions) ? permissions : [permissions];
  await db.collection('roles').insertOne({ name, permissions: perms });
  res.redirect('/admin/roles');
});

router.get('/:id/edit', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const role = await db.collection('roles').findOne({ _id: ObjectId(req.params.id) });
  const allPermissions = await db.collection('permissions').find().toArray();
  res.render('admin/role-edit', { role, allPermissions });
});

router.post('/:id/edit', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const { name, permissions = [] } = req.body;
  const perms = Array.isArray(permissions) ? permissions : [permissions];
  await db.collection('roles').updateOne({ _id: ObjectId(req.params.id) }, { $set: { name, permissions: perms } });
  res.redirect('/admin/roles');
});

router.post('/:id/delete', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  await db.collection('roles').deleteOne({ _id: ObjectId(req.params.id) });
  res.redirect('/admin/roles');
});

module.exports = router;