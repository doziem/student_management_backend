const { getUserByEmail } = require("../repository/user.repository");

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const [rows] = await getUserByEmail(email);

  const user = rows[0];

  const valid = await bcrypt.compare(
    password,
    user ? user.password_hash : process.env.DUMMY_HASH,
  );

  if (!user || !valid) throw new AppError("Invalid email or password", 401);
  if (!user.is_active)
    throw new AppError("This account has been disabled", 403);

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    },
  );
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role },
  });
});

module.exports = { login };
