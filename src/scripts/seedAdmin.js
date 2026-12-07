require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

(async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.');
    process.exit(1);
  }
  const email = ADMIN_EMAIL.trim().toLowerCase();
  try {
    const [rows] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) {
      console.log(`Admin already exists: ${email}`);
    } else {
      await pool.execute('INSERT INTO users (email, password_hash, role) VALUES (?, ?, "admin")', [
        email,
        await bcrypt.hash(ADMIN_PASSWORD, 12),
      ]);
      console.log(`Created admin: ${email}`);
    }
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
