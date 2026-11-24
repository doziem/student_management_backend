const { withTransaction } = require("../config/db");
const { SELECT_TEACHER } = require("../repository/teacher.repository");
const { getUserByEmail } = require("../repository/user.repository");
const { AppError } = require("../util");

const createTeacher = asyncHandler(async (req, res) => {
  const requestBody = req.body;
  const passwordHash = await bcrypt.hash(requestBody.password, 12);

  const [existingUser] = await getUserByEmail(requestBody.email);

  if (existingUser) {
    throw new AppError("Account already exist with this email", 403);
  }

  const id = await withTransaction(async (conn) => {
    const [createdUser] = await conn.execute(
      'INSERT INTO users (email, password_hash, role) VALUES (?, ?, "teacher")',
      [requestBody.email, passwordHash],
    );

    const [teacher] = await conn.execute(
      `INSERT INTO teachers (user_id, staff_no, first_name, last_name,phone,qualification) VALUES (?, ?, ?, ?, ?, ?)`,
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

  const [rows] = await pool.execute(`${SELECT_TEACHER} WHERE teacher.id = ?`, [
    id,
  ]);

  res.status(201).json({ teacher: rows[0] });
});

module.exports = { createTeacher };
