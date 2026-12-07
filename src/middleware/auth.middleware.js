const jwt = require("jsonwebtoken");
const { AppError } = require("../util");
const { pool } = require("../config/db");
const { loadUser } = require("../repository/user.repository");

const authenticate = async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token)
    throw new AppError("Authentication required", 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new AppError(
      err.name === "TokenExpiredError" ? "Token expired" : "Invalid token",
      401,
    );
  }

  const [rows] = await loadUser(payload.sub);

  const user = rows[0];

  if (!user || !user.is_active)
    throw new AppError("Account not found or disabled", 401);

  req.user = user;
  next();
};

const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(new AppError("Authentication required", 401));
    if (!roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to do this", 403));
    }
    next();
  };

module.exports = { authenticate, authorize };
