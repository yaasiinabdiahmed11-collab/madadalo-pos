require('dotenv').config();
const bcrypt = require('bcrypt');
const { connectToDb, getDb } = require('./db');

async function seed() {
  const db = await connectToDb();
  const roles = db.collection('roles');
  const users = db.collection('users');
  const menus = db.collection('menus');

  // Roles
  // Create permission docs
  const perms = [
    'CREATE_EMPLOYEE', 'CREATE_ROLE', 'ASSIGN_PERMISSIONS', 'MANAGE_MENUS', 'VIEW_ALL_ORDERS', 'VIEW_ANALYTICS', 'MANAGE_SETTINGS',
    'MANAGE_MENU_ITEMS', 'VIEW_ORDERS', 'CREATE_ORDER', 'SEARCH_ORDERS', 'UPDATE_ORDER_STATUS', 'RECEIVE_NOTIFICATIONS'
  ];
  for (const p of perms) {
    await db.collection('permissions').updateOne({ name: p }, { $set: { name: p } }, { upsert: true });
  }

  // Roles - store permission names for simplicity
  await roles.updateOne({ name: 'Admin' }, { $set: { name: 'Admin', permissions: [
    'CREATE_EMPLOYEE', 'CREATE_ROLE', 'ASSIGN_PERMISSIONS', 'MANAGE_MENUS', 'VIEW_ALL_ORDERS', 'VIEW_ANALYTICS', 'MANAGE_SETTINGS'
  ] } }, { upsert: true });

  await roles.updateOne({ name: 'Employee' }, { $set: { name: 'Employee', permissions: [
    'MANAGE_MENU_ITEMS', 'VIEW_ORDERS', 'CREATE_ORDER', 'SEARCH_ORDERS', 'UPDATE_ORDER_STATUS', 'RECEIVE_NOTIFICATIONS'
  ] } }, { upsert: true });

  const adminRole = await roles.findOne({ name: 'Admin' });

  // Admin user
  const password = 'admin123';
  const hash = await bcrypt.hash(password, 10);
  const res = await users.updateOne(
    { email: 'admin@example.com' },
    { $set: { name: 'System Admin', email: 'admin@example.com', passwordHash: hash, roleId: adminRole._id } },
    { upsert: true }
  );

  // Employee user
  const employeeRole = await roles.findOne({ name: 'Employee' });
  const empPassword = 'employee123';
  const empHash = await bcrypt.hash(empPassword, 10);
  await users.updateOne(
    { email: 'employee@example.com' },
    { $set: { name: 'Employee User', email: 'employee@example.com', passwordHash: empHash, roleId: employeeRole._id } },
    { upsert: true }
  );

  // Sample menu
  await menus.updateOne({ name: 'Cheese Sandwich' }, { $set: { name: 'Cheese Sandwich', price: 4.5, category: 'Sandwiches', available: true } }, { upsert: true });
  await menus.updateOne({ name: 'Espresso' }, { $set: { name: 'Espresso', price: 2.0, category: 'Drinks', available: true } }, { upsert: true });

  console.log('Seed complete. Admin credentials: admin@example.com / admin123  |  Employee credentials: employee@example.com / employee123');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
