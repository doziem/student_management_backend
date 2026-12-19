const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  getPagination,
  paginationMetadata,
  DEFAULT_LIMIT,
  MAX_LIMIT,
} = require("../src/util/pagination");
const { paginateQuery } = require("../src/repository/pagination");

test("pagination defaults and metadata are consistent", () => {
  const pagination = getPagination({});
  assert.deepEqual(pagination, { page: 1, limit: DEFAULT_LIMIT, offset: 0 });
  assert.deepEqual(paginationMetadata(pagination, 45), {
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 45,
    totalPages: 3,
  });
  assert.deepEqual(getPagination({ page: "3", limit: "10" }), {
    page: 3,
    limit: 10,
    offset: 20,
  });
  assert.equal(getPagination({ limit: String(MAX_LIMIT) }).limit, MAX_LIMIT);
});

test("pagination rejects invalid or excessive page values", () => {
  for (const query of [
    { page: "0" },
    { page: "-1" },
    { page: "1.5" },
    { page: "1e2" },
    { page: ["1", "2"] },
    { page: "9007199254740991" },
    { limit: "0" },
    { limit: String(MAX_LIMIT + 1) },
  ]) {
    assert.throws(() => getPagination(query), { statusCode: 400 });
  }
});

test("paginated queries bind limits and offsets and return total count", async () => {
  const calls = [];
  const fakePool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT COUNT")) return [[{ total: 23 }]];
      return [[{ id: 21 }, { id: 22 }]];
    },
  };
  const result = await paginateQuery(
    fakePool,
    "SELECT id FROM records ORDER BY id",
    "SELECT COUNT(*) AS total FROM records",
    ["active"],
    { page: 3, limit: 10, offset: 20 },
  );

  assert.deepEqual(result, { rows: [{ id: 21 }, { id: 22 }], total: 23 });
  assert.equal(calls.length, 2);
  assert.match(calls[0].sql, /LIMIT \? OFFSET \?$/);
  assert.deepEqual(calls[0].params, ["active", 10, 20]);
  assert.deepEqual(calls[1].params, ["active"]);
});
