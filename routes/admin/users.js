const express = require('express');
const router = express.Router();
const { ensureLoggedIn } = require('../../middleware/auth');
const { checkPermission } = require('../../middleware/rbac');
const { getDb } = require('../../db');
const { ObjectId } = require('mongodb');
const { hash } = require('../../utils/hash');

router.get('/', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const users = await db.collection('users').find().toArray();
  const roles = await db.collection('roles').find().toArray();
  res.render('admin/users', { users, roles });
});

router.get('/create', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const roles = await db.collection('roles').find().toArray();
  res.render('admin/user-edit', { user: null, roles });
});

router.post('/create', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const { name, email, password, roleId } = req.body;
  const db = getDb();
  const passwordHash = await hash(password);
  await db.collection('users').insertOne({ name, email, passwordHash, roleId: ObjectId(roleId), active: true });
  res.redirect('/admin/users');
});

router.get('/:id/edit', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const user = await db.collection('users').findOne({ _id: ObjectId(req.params.id) });
  const roles = await db.collection('roles').find().toArray();
  res.render('admin/user-edit', { user, roles });
});

router.post('/:id/edit', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const { name, email, password, roleId } = req.body;
  const update = { name, email, roleId: ObjectId(roleId) };
  if (password && password.length) update.passwordHash = await hash(password);
  await db.collection('users').updateOne({ _id: ObjectId(req.params.id) }, { $set: update });
  res.redirect('/admin/users');
});

router.post('/:id/delete', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  await db.collection('users').deleteOne({ _id: ObjectId(req.params.id) });
  res.redirect('/admin/users');
});

module.exports = router;