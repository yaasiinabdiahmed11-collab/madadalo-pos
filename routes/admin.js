const express = require('express');
const router = express.Router();
const { ensureLoggedIn, checkPermission } = require('../middleware/auth');
const { getDb } = require('../db');
const { ObjectId } = require('mongodb');

// Admin dashboard
router.get('/dashboard', ensureLoggedIn, checkPermission('VIEW_ANALYTICS') , async (req, res) => {
  const db = getDb();
  const ordersCount = await db.collection('orders').countDocuments();
  const usersCount = await db.collection('users').countDocuments();
  const menusCount = await db.collection('menus').countDocuments();
  res.render('admin/dashboard', { ordersCount, usersCount, menusCount });
});

// Menu management
const upload = require('../middleware/upload');
const fs = require('fs');
const path = require('path');

// Mount additional admin CRUD modules
const rolesRoutes = require('./admin/roles');
const permissionsRoutes = require('./admin/permissions');
const usersRoutes = require('./admin/users');

router.use('/roles', rolesRoutes);
router.use('/permissions', permissionsRoutes);
router.use('/users', usersRoutes);

router.get('/menu', ensureLoggedIn, checkPermission('MANAGE_MENUS'), async (req, res) => {
  const db = getDb();
  const menus = await db.collection('menus').find().toArray();
  res.render('admin/menu-list', { menus });
});

// add with image
router.post('/menu/add', ensureLoggedIn, checkPermission('MANAGE_MENUS'), upload.single('image'), async (req, res) => {
  const db = getDb();
  const { name, price, category } = req.body;
  const doc = { name, price: parseFloat(price), category, available: true };
  if (req.file) doc.imageUrl = `/images/${req.file.filename}`;
  await db.collection('menus').insertOne(doc);
  res.redirect('/admin/menu');
});

router.get('/menu/:id/edit', ensureLoggedIn, checkPermission('MANAGE_MENUS'), async (req, res) => {
  const db = getDb();
  const menu = await db.collection('menus').findOne({ _id: ObjectId(req.params.id) });
  res.render('admin/menu-edit', { menu });
});

// edit with image replace
router.post('/menu/:id/edit', ensureLoggedIn, checkPermission('MANAGE_MENUS'), upload.single('image'), async (req, res) => {
  const db = getDb();
  const { name, price, category, available } = req.body;
  const update = { name, price: parseFloat(price), category, available: !!available };
  if (req.file) update.imageUrl = `/images/${req.file.filename}`;

  // if replacing image, delete old file
  const menu = await db.collection('menus').findOne({ _id: ObjectId(req.params.id) });
  if (req.file && menu && menu.imageUrl) {
    const oldPath = path.join(__dirname, '..', 'public', menu.imageUrl);
    fs.unlink(oldPath, () => {});
  }

  await db.collection('menus').updateOne({ _id: ObjectId(req.params.id) }, { $set: update });
  res.redirect('/admin/menu');
});

router.post('/menu/:id/delete', ensureLoggedIn, checkPermission('MANAGE_MENUS'), async (req, res) => {
  const db = getDb();
  const menu = await db.collection('menus').findOne({ _id: ObjectId(req.params.id) });
  if (menu && menu.imageUrl) {
    const oldPath = path.join(__dirname, '..', 'public', menu.imageUrl);
    fs.unlink(oldPath, () => {});
  }
  await db.collection('menus').deleteOne({ _id: ObjectId(req.params.id) });
  res.redirect('/admin/menu');
});

// Orders - recent orders (admin does not provide order creation)
// normalizeItems left available for utilities or future reporting
const { normalizeItems } = require('../utils/parseItems');

router.get('/orders/recent', ensureLoggedIn, checkPermission('VIEW_ALL_ORDERS'), async (req, res) => {
  const db = getDb();
  const orders = await db.collection('orders').find().sort({ createdAt: -1 }).limit(50).toArray();
  res.render('admin/orders-list', { orders });
});

router.get('/orders/:id', ensureLoggedIn, checkPermission('VIEW_ALL_ORDERS'), async (req, res) => {
  const db = getDb();
  const order = await db.collection('orders').findOne({ _id: ObjectId(req.params.id) });
  res.render('admin/order-view', { order });
});

router.post('/orders/:id/status', ensureLoggedIn, checkPermission('UPDATE_ORDER_STATUS'), async (req, res) => {
  const db = getDb();
  const { status } = req.body;
  await db.collection('orders').updateOne({ _id: ObjectId(req.params.id) }, { $set: { status } });
  res.redirect('/admin/orders/recent');
});

// Payments
router.get('/payments', ensureLoggedIn, checkPermission('VIEW_ALL_ORDERS'), async (req, res) => {
  const db = getDb();
  const orders = await db.collection('orders').find().sort({ createdAt: -1 }).limit(100).toArray();
  res.render('admin/payments', { orders });
});

router.post('/payments/:id/toggle', ensureLoggedIn, checkPermission('VIEW_ALL_ORDERS'), async (req, res) => {
  const db = getDb();
  const order = await db.collection('orders').findOne({ _id: ObjectId(req.params.id) });
  await db.collection('orders').updateOne({ _id: ObjectId(req.params.id) }, { $set: { paid: !order.paid } });
  res.redirect('/admin/payments');
});

// Reports
router.get('/reports', ensureLoggedIn, checkPermission('VIEW_ANALYTICS'), async (req, res) => {
  const db = getDb();

  const startOfToday = new Date(); startOfToday.setHours(0,0,0,0);
  const startOfMonth = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), 1);

  const todayOrders = await db.collection('orders').find({ createdAt: { $gte: startOfToday } }).toArray();
  const monthOrders = await db.collection('orders').find({ createdAt: { $gte: startOfMonth } }).toArray();

  const sum = arr => arr.reduce((s, o) => s + (o.total || 0), 0);
  const paymentsToday = todayOrders.filter(o => o.paid).length;
  const salesToday = sum(todayOrders);
  const paymentsMonth = monthOrders.filter(o => o.paid).length;
  const salesMonth = sum(monthOrders);

  // top selling item
  const pipeline = [
    { $unwind: '$items' },
    { $group: { _id: '$items.menuId', name: { $first: '$items.name' }, qty: { $sum: '$items.qty' } } },
    { $sort: { qty: -1 } },
    { $limit: 1 }
  ];

  const top = await db.collection('orders').aggregate(pipeline).toArray();
  const topItem = top[0] || null;

  // sales over time (last 14 days)
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
    days.push(d);
  }
  const salesByDay = [];
  for (let d of days) {
    const next = new Date(d); next.setDate(d.getDate() + 1);
    const arr = await db.collection('orders').find({ createdAt: { $gte: d, $lt: next } }).toArray();
    salesByDay.push(arr.reduce((s, o) => s + (o.total || 0), 0));
  }

  res.render('admin/reports', { paymentsToday, salesToday, paymentsMonth, salesMonth, topItem, salesByDay, days });
});

// Employees
router.get('/employees', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const q = {};
  if (req.query.q) q.name = { $regex: req.query.q, $options: 'i' };
  const employeeRole = await db.collection('roles').findOne({ name: 'Employee' });
  const employees = await db.collection('users').find({ roleId: employeeRole._id, ...q }).toArray();
  res.render('admin/employees', { employees });
});

router.post('/employees/add', ensureLoggedIn, checkPermission('CREATE_EMPLOYEE'), async (req, res) => {
  const db = getDb();
  const bcrypt = require('bcrypt');
  const { name, email, password } = req.body;
  const employeeRole = await db.collection('roles').findOne({ name: 'Employee' });
  const hash = await bcrypt.hash(password, 10);
  await db.collection('users').insertOne({ name, email, passwordHash: hash, roleId: employeeRole._id, active: true });
  res.redirect('/admin/employees');
});

module.exports = router;
