const { test } = require("node:test");
const assert = require("node:assert/strict");
const { registrationSchema } = require("../src/model/register.schema");
const { createUniqueNumber } = require("../src/scripts/generator");

test("registration does not require client-provided admission or staff numbers", () => {
  const credentials = { email: "person@example.com", password: "password123" };
  assert.equal(registrationSchema.parse({
    ...credentials,
    role: "student",
    first_name: "Student",
    last_name: "Example",
  }).admission_no, undefined);
  assert.equal(registrationSchema.parse({
    ...credentials,
    role: "teacher",
    first_name: "Teacher",
    last_name: "Example",
  }).staff_no, undefined);
});

test("unique number generation retries an insertion collision", async () => {
  const connection = {
    async execute() {
      return [[]];
    },
  };
  let attempts = 0;
  const { no, result } = await createUniqueNumber("student", connection, async (candidate) => {
    attempts += 1;
    if (attempts === 1) {
      const error = new Error("Duplicate admission number");
      error.code = "ER_DUP_ENTRY";
      error.sqlMessage = "Duplicate entry for admission_no";
      throw error;
    }
    return candidate;
  });

  assert.equal(attempts, 2);
  assert.match(no, /^STU-\d{4}-\d{6}$/);
  assert.equal(result, no);
});
