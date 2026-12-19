const AppError = require("./errors/Apperror");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const positiveInteger = (value, name, fallback) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new AppError(`${name} must be a positive integer`, 400);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new AppError(`${name} must be a positive integer`, 400);
  }
  return parsed;
};

const getPagination = (query) => {
  const page = positiveInteger(query.page, "page", DEFAULT_PAGE);
  const requestedLimit = positiveInteger(query.limit, "limit", DEFAULT_LIMIT);
  if (requestedLimit > MAX_LIMIT) {
    throw new AppError(`limit must not exceed ${MAX_LIMIT}`, 400);
  }
  const offset = (page - 1) * requestedLimit;
  if (!Number.isSafeInteger(offset)) throw new AppError("page is too large", 400);
  return { page, limit: requestedLimit, offset };
};

const paginationMetadata = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

module.exports = { getPagination, paginationMetadata, DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT };
