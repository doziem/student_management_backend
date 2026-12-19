const paginateQuery = async (pool, selectSql, countSql, params, pagination) => {
  const [[rows], [countRows]] = await Promise.all([
    pool.execute(
      `${selectSql} LIMIT ${pagination.limit} OFFSET ${pagination.offset}`,
      params,
    ),
    pool.execute(countSql, params),
  ]);
  return { rows, total: Number(countRows[0].total) };
};

module.exports = { paginateQuery };
