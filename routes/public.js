const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

const { ObjectId } = require('mongodb');

router.get('/', async (req, res) => {
  res.render('public/index');
});

router.post('/setname', (req, res) => {
  const { name } = req.body;
  req.session.customer = { name: name || 'Guest' };
  res.redirect('/menu');
});

router.get('/menu', async (req, res) => {
  const db = getDb();
  const menus = await db.collection('menus').find({ available: true }).toArray();
  res.render('public/menu', { menus });
});

router.post('/cart/add', (req, res) => {
  const { id, qty } = req.body;
  req.session.cart = req.session.cart || [];
  const existing = req.session.cart.find(i => i.id === id);
  if (existing) existing.qty += parseInt(qty || 1);
  else req.session.cart.push({ id, qty: parseInt(qty || 1) });
  res.redirect('/menu?added=1');
});

router.post('/cart/clear', (req, res) => {
  req.session.cart = [];
  res.redirect('/cart');
});

router.get('/cart', async (req, res) => {
  const db = getDb();
  const cart = req.session.cart || [];
  let items = [];
  if (cart.length > 0) {
    try {
      const ids = cart.map(c => new ObjectId(c.id));
      const menus = await db.collection('menus').find({ _id: { $in: ids } }).toArray();
      items = cart.map(c => {
        const m = menus.find(mm => mm._id.toString() === c.id) || { price: 0, name: 'Unknown', imageUrl: nul };
        return { id: c.id, name: m.name, price: m.price || 0, qty: c.qty, imageUrl: m.imageUrl };
      });
    } catch (e) {
      console.error(e);
      items = [];
    }
  }
  res.render('public/cart', { items });
});

router.post('/checkout', async (req, res) => {
  const db = getDb();
  const cart = req.session.cart || [];
  if (cart.length === 0) return res.redirect('/cart');

  try {
    const ids = cart.map(c => new ObjectId(c.id));
    const menus = await db.collection('menus').find({ _id: { $in: ids } }).toArray();

    let total = 0;
    const items = cart.map(c => {
      const m = menus.find(mm => mm._id.toString() === c.id) || { price: 0, name: 'Unknown' };
      const sub = (m.price || 0) * c.qty;
      total += sub;
      return { menuId: new ObjectId(c.id), name: m.name, price: m.price || 0, qty: c.qty };
    });

    const order = { customerName: req.session.customer ? req.session.customer.name : 'Guest', items, total, status: 'PAID', paid: true, createdAt: new Date() };
    const r = await db.collection('orders').insertOne(order);

    req.session.cart = [];
    res.render('public/checkout-success', { orderId: r.insertedId, total });
  } catch (e) {
    console.error(e);
    res.redirect('/cart');
  }
});

module.exports = router;
