const { pool } = require("../config/db");

const getUserByEmail = async (email) => {
  pool.execute(
    "SELECT id, email, password_hash, role, is_active FROM users WHERE email = ?",
    [email],
  );
};

module.exports = { getUserByEmail };
