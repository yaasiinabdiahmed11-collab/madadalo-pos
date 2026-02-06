const bcrypt = require('bcrypt');
module.exports = {
  hash(password, rounds = 10) { return bcrypt.hash(password, rounds); },
  compare(password, hash) { return bcrypt.compare(password, hash); }
};