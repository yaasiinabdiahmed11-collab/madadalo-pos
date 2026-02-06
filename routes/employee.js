const express = require('express');
const router = express.Router();
const { ensureLoggedIn, checkPermission, requireRole } = require('../middleware/auth');
const { getDb } = require('../db');
const { ObjectId } = require('mongodb');

// Employee dashboard with role guard
router.get('/dashboard', ensureLoggedIn, requireRole('Employee'), (req, res) => {
  res.render('employee/dashboard');
});

// Menu management (basic)
const upload = require('../middleware/upload');
const fs = require('fs');
const path = require('path');

router.get('/menu', ensureLoggedIn, requireRole('Employee'), checkPermission('MANAGE_MENU_ITEMS'), async (req, res) => {
  const db = getDb();
  const menus = await db.collection('menus').find().toArray();
  res.render('employee/menu-list', { menus });
});

router.post('/menu', ensureLoggedIn, requireRole('Employee'), checkPermission('MANAGE_MENU_ITEMS'), upload.single('image'), async (req, res) => {
  const db = getDb();
  const { name, price, category } = req.body;
  const doc = { name, price: parseFloat(price), category, available: true };
  if (req.file) doc.imageUrl = `/images/${req.file.filename}`;
  await db.collection('menus').insertOne(doc);
  res.redirect('/employee/menu');
});


// Menu edit/delete
router.get('/menu/:id/edit', ensureLoggedIn, requireRole('Employee'), checkPermission('MANAGE_MENU_ITEMS'), async (req, res) => {
  const db = getDb();
  const menu = await db.collection('menus').findOne({ _id: ObjectId(req.params.id) });
  res.render('employee/menu-edit', { menu });
});

router.post('/menu/:id/edit', ensureLoggedIn, requireRole('Employee'), checkPermission('MANAGE_MENU_ITEMS'), async (req, res) => {
  const db = getDb();
  const { name, price, category, available } = req.body;
  await db.collection('menus').updateOne({ _id: ObjectId(req.params.id) }, { $set: { name, price: parseFloat(price), category, available: !!available } });
  res.redirect('/employee/menu');
});

router.post('/menu/:id/delete', ensureLoggedIn, requireRole('Employee'), checkPermission('MANAGE_MENU_ITEMS'), async (req, res) => {
  const db = getDb();
  await db.collection('menus').deleteOne({ _id: ObjectId(req.params.id) });
  res.redirect('/employee/menu');
});

// Orders - create new order & recent orders
router.get('/orders/new', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), async (req, res) => {
  const db = getDb();
  const menus = await db.collection('menus').find({ available: true }).toArray();
  const cart = req.session.employeeCart || [];
  const cartCount = cart.reduce((s, c) => s + (c.qty || 0), 0);
  const customerName = req.session.customer ? req.session.customer.name : '';
  res.render('employee/orders-new', { menus, cartCount, customerName });
});

// Employee cart endpoints
router.post('/cart/add', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), async (req, res) => {
  const { id, qty, customerName } = req.body;

  if (customerName) {
    req.session.customer = { name: customerName };
  }

  req.session.employeeCart = req.session.employeeCart || [];
  const existing = req.session.employeeCart.find(i => i.id === id);
  if (existing) existing.qty += parseInt(qty || 1);
  else req.session.employeeCart.push({ id, qty: parseInt(qty || 1) });
  res.redirect('/employee/orders/new?added=1');
});

router.get('/cart', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), async (req, res) => {
  const db = getDb();
  const cart = req.session.employeeCart || [];
  const ids = cart.map(c => ObjectId(c.id));
  const menus = await db.collection('menus').find({ _id: { $in: ids } }).toArray();
  const items = cart.map(c => {
    const m = menus.find(mm => mm._id == c.id) || { price: 0, name: 'Unknown' };
    return { id: c.id, name: m.name, price: m.price || 0, qty: c.qty };
  });
  res.render('employee/cart', { items, customerName: req.session.customer ? req.session.customer.name : '' });
});

router.post('/cart/clear', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), (req, res) => {
  req.session.employeeCart = [];
  res.redirect('/employee/cart');
});

router.post('/checkout', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), async (req, res) => {
  const db = getDb();
  const cart = req.session.employeeCart || [];
  if (!cart || cart.length === 0) return res.render('employee/orders-success', { order: { customerName: req.body.customerName || (req.session.customer ? req.session.customer.name : 'Guest'), items: [], total: 0 } });
  const ids = cart.map(c => ObjectId(c.id));
  const menus = await db.collection('menus').find({ _id: { $in: ids } }).toArray();
  let total = 0;
  const items = cart.map(c => {
    const m = menus.find(mm => mm._id == c.id) || { price: 0, name: 'Unknown' };
    const sub = (m.price || 0) * c.qty;
    total += sub;
    return { menuId: ObjectId(c.id), name: m.name, price: m.price || 0, qty: c.qty };
  });
  const order = { customerName: req.body.customerName || (req.session.customer ? req.session.customer.name : 'Guest'), items, total, status: 'PAID', paid: true, createdAt: new Date() };
  await db.collection('orders').insertOne(order);
  req.session.employeeCart = [];
  res.render('employee/orders-success', { order });
});

const { normalizeItems } = require('../utils/parseItems');

router.post('/orders/new', ensureLoggedIn, requireRole('Employee'), checkPermission('CREATE_ORDER'), async (req, res) => {
  const db = getDb();
  const { customerName } = req.body;

  const normalized = normalizeItems(req.body);
  if (normalized.length === 0) {
    const hasAnyNonZero = Object.values(req.body).some(v => {
      if (Array.isArray(v)) return v.some(x => String(x).trim() !== '0' && String(x).trim() !== '');
      return String(v).trim() !== '' && String(v).trim() !== '0';
    });
    if (hasAnyNonZero) console.warn('Order submission had values but normalized to zero items', req.body);
  }

  const parsedItems = [];
  let total = 0;
  for (const it of normalized) {
    try {
      const menu = await db.collection('menus').findOne({ _id: ObjectId(it.id) });
      if (!menu) continue;
      parsedItems.push({ menuId: menu._id, name: menu.name, price: menu.price || 0, qty: it.qty });
      total += (menu.price || 0) * it.qty;
    } catch (e) {
      continue;
    }
  }

  const order = { customerName: customerName || 'Guest', items: parsedItems, total, status: 'PAID', paid: true, createdAt: new Date() };
  await db.collection('orders').insertOne(order);
  res.render('employee/orders-success', { order });
});

// Employees should not see the global recent orders list by default.
// Restrict to admins or roles with VIEW_ALL_ORDERS permission.
router.get('/orders', ensureLoggedIn, requireRole('Employee'), checkPermission('VIEW_ALL_ORDERS'), async (req, res) => {
  const db = getDb();
  const orders = await db.collection('orders').find().sort({ createdAt: -1 }).limit(50).toArray();
  res.render('employee/orders-list', { orders });
});

// Search orders by customer name
router.get('/orders/search', ensureLoggedIn, requireRole('Employee'), checkPermission('SEARCH_ORDERS'), async (req, res) => {
  const db = getDb();
  const q = req.query.q || '';
  const orders = await db.collection('orders').find({ customerName: { $regex: q, $options: 'i' } }).sort({ createdAt: -1 }).limit(50).toArray();
  res.render('employee/orders-list', { orders, query: q });
});

router.get('/orders/:id', ensureLoggedIn, requireRole('Employee'), checkPermission('VIEW_ORDERS'), async (req, res) => {
  const db = getDb();
  const order = await db.collection('orders').findOne({ _id: ObjectId(req.params.id) });
  res.render('employee/order-view', { order });
});

router.post('/orders/:id/status', ensureLoggedIn, requireRole('Employee'), checkPermission('UPDATE_ORDER_STATUS'), async (req, res) => {
  const db = getDb();
  const { status } = req.body;
  await db.collection('orders').updateOne({ _id: ObjectId(req.params.id) }, { $set: { status } });
  res.redirect('/employee/orders');
});

module.exports = router;

module.exports = router;
