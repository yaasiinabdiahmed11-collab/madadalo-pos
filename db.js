const { MongoClient } = require('mongodb');
const url = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/madadalo';
let client;
let db;

async function connectToDb() {
  if (db) return db;
  client = new MongoClient(url);
  await client.connect();
  db = client.db();
  console.log('Connected to MongoDB:', url);
  return db;
}

function getDb() {
  if (!db) throw new Error('Must connect to DB first.');
  return db;
}

async function closeDb() {
  if (client) {
    try {
      await client.close();
      client = null;
      db = null;
      console.log('MongoDB connection closed.');
    } catch (err) {
      console.error('Error closing MongoDB connection', err);
    }
  }
}

module.exports = { connectToDb, getDb, closeDb };
