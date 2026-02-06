const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Simple poll endpoint for new orders since timestamp
router.get('/orders/new', async (req, res) => {
  const db = getDb();
  const since = parseInt(req.query.since || 0, 10);
  const q = {};
  if (since) q.createdAt = { $gt: new Date(since) };
  const orders = await db.collection('orders').find(q).sort({ createdAt: -1 }).toArray();
  res.json({ orders });
});

module.exports = router;
