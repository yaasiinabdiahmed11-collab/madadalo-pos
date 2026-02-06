const { getDb } = require('../db');
const { ObjectId } = require('mongodb');

function collection() {
  return getDb().collection('roles');
}

module.exports = {
  async create(doc) {
    const res = await collection().insertOne(doc);
    return res.ops ? res.ops[0] : { _id: res.insertedId, ...doc };
  },
  async find(query = {}) {
    return collection().find(query).toArray();
  },
  async findById(id) {
    return collection().findOne({ _id: ObjectId(id) });
  },
  async update(id, update) {
    await collection().updateOne({ _id: ObjectId(id) }, { $set: update });
    return this.findById(id);
  },
  async delete(id) {
    return collection().deleteOne({ _id: ObjectId(id) });
  }
};