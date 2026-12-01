const { User, sequelize } = require('../models');

function findBySchoolId(schoolId) {
  return User.findOne({ where: { school_id: schoolId } });
}

// The ONLY query that reads the password hash: login needs it to compare.
function findForLogin(schoolId) {
  return User.scope('withPassword').findOne({ where: { school_id: schoolId } });
}

function findById(userId) {
  return User.findByPk(userId);
}

function findByEmail(email) {
  return User.findOne({ where: { email } });
}

function findByUsername(username) {
  return User.findOne({ where: { username } });
}

function findAll() {
  return User.findAll({ order: [['user_id', 'ASC']] });
}

function create(data) {
  return User.create(data);
}

function update(user, changes) {
  return user.update(changes);
}
function countAdmins() {
  return User.count({
    where: sequelize.where(
      sequelize.fn('UPPER', sequelize.col('role')),
      'ADMIN'
    ),
  });
}
module.exports = {
  findBySchoolId,
  findByEmail,
  findByUsername,
  findForLogin,
  findById,
  findAll,
  create,
  update,
  countAdmins,
};
