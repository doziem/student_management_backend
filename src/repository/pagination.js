const paginateQuery = async (pool, selectSql, countSql, params, pagination) => {
  const [[rows], [countRows]] = await Promise.all([
    pool.execute(`${selectSql} LIMIT ? OFFSET ?`, [
      ...params,
      pagination.limit,
      pagination.offset,
    ]),
    pool.execute(countSql, params),
  ]);
  return { rows, total: Number(countRows[0].total) };
};

module.exports = { paginateQuery };
