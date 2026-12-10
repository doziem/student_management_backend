require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const {
  getUserByEmail,
  createAdmin,
} = require('../repository/user.repository');

(async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL?.trim() || !ADMIN_PASSWORD) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment first.');
    process.exit(1);
  }
  const email = ADMIN_EMAIL.trim().toLowerCase();
  try {
    const [rows] = await getUserByEmail(email);
    if (rows.length) {
      if (rows[0].role !== 'admin' || !rows[0].is_active) {
        throw new Error('An account with this email already exists but is not an active admin.');
      }
      console.log(`Admin already exists: ${email}`);
    } else {
      await createAdmin(email, await bcrypt.hash(ADMIN_PASSWORD, 12));
      console.log(`Created admin: ${email}`);
    }
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
