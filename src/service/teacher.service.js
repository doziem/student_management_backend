const { pool, withTransaction } = require("../config/db");
const { SELECT_TEACHER } = require("../repository/teacher.repository");
const { getUserByEmail } = require("../repository/user.repository");
const { AppError } = require("../util");
const bcrypt = require("bcryptjs");

const nullIfUndefined = (value) => value ?? null;

const createTeacher = async (req, res) => {
  const requestBody = req.body;
  const [existingUsers] = await getUserByEmail(requestBody.email);

  if (existingUsers.length > 0) {
    throw new AppError("An account already exists with this email", 409);
  }

  const passwordHash = await bcrypt.hash(requestBody.password, 12);
  let id;
  try {
    id = await withTransaction(async (conn) => {
      const [createdUser] = await conn.execute(
        'INSERT INTO users (email, password_hash, role) VALUES (?, ?, "teacher")',
        [requestBody.email, passwordHash],
      );

      const [teacher] = await conn.execute(
        `INSERT INTO teachers (user_id, staff_no, first_name, last_name, phone, qualification) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          createdUser.insertId,
          requestBody.staff_no,
          requestBody.first_name,
          requestBody.last_name,
          nullIfUndefined(requestBody.phone),
          nullIfUndefined(requestBody.qualification),
        ],
      );
      return teacher.insertId;
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError("Email or staff number is already in use", 409);
    }
    throw error;
  }

  const [rows] = await pool.execute(`${SELECT_TEACHER} WHERE t.id = ?`, [
    id,
  ]);

  res.status(201).json({ teacher: rows[0] });
};

module.exports = { createTeacher };
