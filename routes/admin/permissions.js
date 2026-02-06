const express = require('express');
const router = express.Router();
const { ensureLoggedIn } = require('../../middleware/auth');
const { checkPermission } = require('../../middleware/rbac');
const { getDb } = require('../../db');
const { ObjectId } = require('mongodb');

router.get('/', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const permissions = await db.collection('permissions').find().toArray();
  res.render('admin/permissions', { permissions });
});

router.get('/create', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), (req, res) => {
  const menuOptions = [
    { value: '', label: 'None (no menu)' },
    { value: 'menu-1', label: 'Menu 1 — Front of House' },
    { value: 'menu-2', label: 'Menu 2 — Kitchen/Staff' },
    { value: 'menu-3', label: 'Menu 3 — Specials' },
    { value: 'menu-4', label: 'Menu 4 — Reports/Analytics' }
  ];
  res.render('admin/permission-edit', { permission: null, menuOptions });
});

router.post('/create', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const { name, menuId } = req.body;
  const db = getDb();
  await db.collection('permissions').insertOne({ name, menuId: menuId || null });
  res.redirect('/admin/permissions');
});

router.get('/:id/edit', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const permission = await db.collection('permissions').findOne({ _id: ObjectId(req.params.id) });
  const menuOptions = [
    { value: '', label: 'None (no menu)' },
    { value: 'menu-1', label: 'Menu 1 — Front of House' },
    { value: 'menu-2', label: 'Menu 2 — Kitchen/Staff' },
    { value: 'menu-3', label: 'Menu 3 — Specials' },
    { value: 'menu-4', label: 'Menu 4 — Reports/Analytics' }
  ];
  res.render('admin/permission-edit', { permission, menuOptions });
});

router.post('/:id/edit', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  const { name, menuId } = req.body;
  await db.collection('permissions').updateOne({ _id: ObjectId(req.params.id) }, { $set: { name, menuId: menuId || null } });
  res.redirect('/admin/permissions');
});

router.post('/:id/delete', ensureLoggedIn, checkPermission('ASSIGN_PERMISSIONS'), async (req, res) => {
  const db = getDb();
  await db.collection('permissions').deleteOne({ _id: ObjectId(req.params.id) });
  res.redirect('/admin/permissions');
});

module.exports = router;