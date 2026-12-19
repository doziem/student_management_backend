const AppError = require("./errors/Apperror");

const getSearchPattern = (value) => {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new AppError("Search must be a single string", 400);

  const search = value.trim();
  if (search.length > 100) throw new AppError("Search must be 100 characters or fewer", 400);
  if (!search) return undefined;

  return `%${search.replace(/[!%_]/g, "!$&")}%`;
};

module.exports = { getSearchPattern };
