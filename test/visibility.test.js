const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");

const port = process.env.AUTH_TEST_DB_PORT;
if (port) {
  process.env.MYSQL_HOST = "127.0.0.1";
  process.env.MYSQL_PORT = port;
  process.env.MYSQL_USER = "root";
  process.env.MYSQL_PASSWORD = "test-only";
  process.env.MYSQL_DATABASE = "student_management_access_test";
  process.env.JWT_SECRET = "test-only";
}

let pool;
let server;
let baseUrl;
const tokens = {};

before(async () => {
  if (!port) return;
  const setup = await mysql.createConnection({
    host: "127.0.0.1", port: Number(port), user: "root", password: "test-only",
    database: "student_management_access_test", multipleStatements: true,
  });
  try {
    const [existing] = await setup.query("SHOW TABLES");
    assert.equal(existing.length, 0, "Integration tests require an empty disposable database");
    const migrations = path.join(__dirname, "../db/migrations");
    const originalMigrations = fs.readdirSync(migrations)
      .filter((name) => name.endsWith(".sql") && name < "009")
      .sort();
    for (const name of originalMigrations) {
      await setup.query(fs.readFileSync(path.join(migrations, name), "utf8"));
    }
    await setup.query(`
      INSERT INTO users (id, email, password_hash, role) VALUES
        (1, 'admin@test.invalid', 'x', 'admin'),
        (2, 'student1@test.invalid', 'x', 'student'),
        (3, 'student2@test.invalid', 'x', 'student'),
        (4, 'teacher1@test.invalid', 'x', 'teacher'),
        (5, 'teacher2@test.invalid', 'x', 'teacher'),
        (6, 'unlinked@test.invalid', 'x', 'student');
      INSERT INTO students (id, user_id, admission_no, first_name, last_name) VALUES
        (1, 2, 'S1', 'Student', 'One'), (2, 3, 'S2', 'Student', 'Two');
      INSERT INTO teachers (id, user_id, staff_no, first_name, last_name) VALUES
        (1, 4, 'T1', 'Teacher', 'One'), (2, 5, 'T2', 'Teacher', 'Two');
      INSERT INTO classes (id, name, academic_year, form_teacher_id) VALUES
        (1, 'A', '2025/2026', 1), (2, 'B', '2025/2026', 2);
      INSERT INTO subjects (id, name, code) VALUES (1, 'Math', 'MTH'), (2, 'Art', 'ART');
      INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES
        (1, 1, 1), (2, 2, 2);
      INSERT INTO enrollments (id, student_id, class_id, status) VALUES
        (1, 1, 1, 'completed'), (2, 2, 2, 'active');
      INSERT INTO results (id, enrollment_id, subject_id, term, exam_type, score, max_score) VALUES
        (1, 1, 1, 'first', 'exam', 80, 100), (2, 2, 2, 'first', 'exam', 90, 100),
        (3, 1, 2, 'third', 'exam', 70, 100);
    `);
    for (const name of [
      "009_add_class_subject_term.sql",
      "010_drop_class_subject_unique.sql",
      "011_copy_class_subject_terms.sql",
      "012_add_subject_term.sql",
      "013_create_student_subjects.sql",
      "014_preserve_student_subjects.sql",
      "015_combine_result_components.sql",
    ]) {
      await setup.query(fs.readFileSync(path.join(migrations, name), "utf8"));
    }
    await setup.query(fs.readFileSync(path.join(migrations, "014_preserve_student_subjects.sql"), "utf8"));
    const [migrated] = await setup.query(
      "SELECT term, teacher_id FROM class_subjects WHERE class_id = 1 AND subject_id = 1 ORDER BY term",
    );
    assert.deepEqual(migrated.map((row) => [row.term, row.teacher_id]), [
      ["first", 1], ["second", 1], ["third", 1],
    ]);
    const [subjects] = await setup.query(
      "SELECT term FROM student_subjects WHERE enrollment_id = 1 AND subject_id = 1 ORDER BY term",
    );
    assert.deepEqual(subjects.map((row) => row.term), ["first", "second", "third"]);
    const [historical] = await setup.query(
      "SELECT term FROM student_subjects WHERE enrollment_id = 1 AND subject_id = 2",
    );
    assert.deepEqual(historical.map((row) => row.term), ["third"]);
    await setup.query("DELETE FROM results WHERE id = 3");
    await setup.query("DELETE FROM student_subjects WHERE enrollment_id = 1 AND subject_id = 2");
  } finally {
    await setup.end();
  }

  const express = require("express");
  const app = express();
  app.use(express.json());
  app.use("/classes", require("../src/routes/class.routes"));
  app.use("/subjects", require("../src/routes/subject.routes"));
  app.use("/results", require("../src/routes/result.routes"));
  app.use("/teachers", require("../src/routes/teacher.routes"));
  app.use("/students", require("../src/routes/student.routes"));
  app.use(require("../src/util").errorHandler);
  pool = require("../src/config/db").pool;
  server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const [name, id] of Object.entries({ admin: 1, student: 2, teacher: 4, teacher2: 5, unlinked: 6 })) {
    tokens[name] = jwt.sign({ sub: id }, process.env.JWT_SECRET);
  }
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (pool) await pool.end();
});

async function api(role, endpoint, options = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: { Authorization: `Bearer ${tokens[role]}`, "Content-Type": "application/json" },
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}

test("class reads are open to registered roles while other records remain role-scoped", { skip: !port }, async () => {
  const classesPage = await api("admin", "/classes?page=2&limit=1");
  assert.deepEqual(classesPage.body.classes.map((item) => item.id), [2]);
  assert.deepEqual(classesPage.body.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
  assert.equal((await api("admin", "/classes?page=0")).status, 400);

  for (const [endpoint, key] of [["/classes", "classes"], ["/subjects", "subjects"], ["/results", "results"]]) {
    assert.deepEqual((await api("admin", endpoint)).body[key].map((item) => item.id).sort(), [1, 2]);
    if (endpoint === "/classes") {
      for (const role of ["student", "teacher", "unlinked"]) {
        assert.deepEqual((await api(role, endpoint)).body[key].map((item) => item.id).sort(), [1, 2]);
        assert.equal((await api(role, `${endpoint}/2`)).status, 200);
      }
    } else {
      assert.deepEqual((await api("student", endpoint)).body[key].map((item) => item.id), [1]);
      assert.deepEqual((await api("teacher", endpoint)).body[key].map((item) => item.id), [1]);
      assert.deepEqual((await api("unlinked", endpoint)).body[key], []);
      assert.equal((await api("student", `${endpoint}/2`)).status, 404);
      assert.equal((await api("teacher", `${endpoint}/2`)).status, 404);
    }
  }

  assert.deepEqual((await api("admin", "/classes?search=A")).body.classes.map((item) => item.id), [1]);
  assert.deepEqual((await api("student", "/classes?search=B")).body.classes.map((item) => item.id), [2]);
  assert.deepEqual((await api("teacher", "/classes?search=B")).body.classes.map((item) => item.id), [2]);
  const subjectsPage = await api("admin", "/subjects?page=2&limit=1");
  assert.deepEqual(subjectsPage.body.subjects.map((item) => item.id), [1]);
  assert.equal(subjectsPage.body.pagination.total, 2);
  const resultsPage = await api("admin", "/results?page=1&limit=1");
  assert.equal(resultsPage.body.results.length, 1);
  assert.equal(resultsPage.body.pagination.limit, 1);
  assert.equal(resultsPage.body.pagination.total, 2);
  assert.equal((await api("admin", "/subjects?limit=101")).status, 400);
  assert.deepEqual((await api("admin", "/subjects?search=MTH")).body.subjects.map((item) => item.id), [1]);
  assert.deepEqual((await api("student", "/subjects?search=Math")).body.subjects, []);
  assert.ok((await api("teacher2", "/subjects?search=ART")).body.subjects.some((item) => item.id === 2));
  assert.ok((await api("admin", "/results?search=Art")).body.results.every((item) => item.subject_name === "Art"));
  assert.ok((await api("student", "/results?search=Art")).body.results.every((item) => item.subject_name === "Art"));
  assert.ok((await api("teacher2", "/results?search=Art")).body.results.every((item) => item.subject_name === "Art"));
  assert.ok((await api("teacher", "/results?search=Art")).body.results.every((item) => item.subject_name !== "Art"));
  assert.equal((await api("admin", `/classes?search=${"x".repeat(101)}`)).status, 400);
});

test("teachers cannot create or change results outside their assignments", { skip: !port }, async () => {
  const body = { enrollment_id: 2, subject_id: 2, term: "second", assignment_score: 10, test_score: 10, exam_score: 30 };
  assert.equal((await api("teacher", "/results", { method: "POST", body: JSON.stringify(body) })).status, 404);
  assert.equal((await api("teacher", "/results/2", { method: "PUT", body: JSON.stringify(body) })).status, 404);
  assert.equal((await api("teacher", "/results/1", { method: "PUT", body: JSON.stringify(body) })).status, 404);
  body.enrollment_id = 1;
  body.subject_id = 1;
  body.recorded_by = 1;
  const created = await api("teacher", "/results", { method: "POST", body: JSON.stringify(body) });
  assert.equal(created.status, 201);
  assert.equal(created.body.result.recorded_by, 4);
  const updated = await api("teacher", `/results/${created.body.result.id}`, { method: "PUT", body: JSON.stringify({ ...body, exam_score: 45 }) });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.result.total_score, 65);
  assert.equal((await api("student", "/results", { method: "POST", body: JSON.stringify(body) })).status, 403);
});

test("only admins can list teachers and assign subjects to classes", { skip: !port }, async () => {
  const teachers = await api("admin", "/teachers");
  assert.equal(teachers.status, 200);
  assert.deepEqual(teachers.body.teachers.map((teacher) => teacher.id), [1, 2]);
  const teacherPage = await api("admin", "/teachers?page=2&limit=1");
  assert.deepEqual(teacherPage.body.teachers.map((teacher) => teacher.id), [2]);
  assert.equal(teacherPage.body.pagination.total, 2);
  const studentsPage = await api("admin", "/students?page=2&limit=1");
  assert.deepEqual(studentsPage.body.students.map((student) => student.id), [2]);
  assert.equal(studentsPage.body.pagination.total, 2);
  assert.equal((await api("student", "/teachers")).status, 403);
  assert.equal((await api("teacher", "/teachers")).status, 403);
  const studentClasses = await api("student", "/classes");
  assert.deepEqual(studentClasses.body.classes.map((classData) => classData.id).sort(), [1, 2]);
  const studentAssignments = await api("student", "/classes/1/subjects");
  assert.equal(studentAssignments.status, 200);
  assert.ok(studentAssignments.body.assignments.some(
    (assignment) => assignment.subject_id === 1 && assignment.subject_name === "Math",
  ));
  assert.equal((await api("student", "/classes/2/subjects")).status, 200);
  assert.equal((await api("teacher", "/classes/2/subjects")).status, 200);
  const assignmentPage = await api("student", "/classes/1/subjects?page=1&limit=1");
  assert.equal(assignmentPage.body.assignments.length, 1);
  assert.equal(assignmentPage.body.pagination.total, 3);
  const options = { method: "PUT", body: JSON.stringify({ teacher_id: 2, term: "first" }) };
  assert.equal((await api("teacher", "/classes/1/subjects/1", options)).status, 403);
  assert.equal((await api("admin", "/classes/1/subjects/1", options)).status, 204);
  const assignments = await api("admin", "/classes/1/subjects");
  assert.equal(assignments.body.assignments.find((item) => item.subject_id === 1 && item.term === "first").teacher_id, 2);
  assert.equal(assignments.body.assignments.find((item) => item.subject_id === 1 && item.term === "second").teacher_id, 1);
  assert.equal((await api("admin", "/classes/999/subjects/1", options)).status, 404);
  assert.equal((await api("admin", "/classes/1/subjects/1", {
    method: "PUT", body: JSON.stringify({ teacher_id: 2 }),
  })).status, 400);
});

test("term filters and teacher result permissions follow each term's assignment", { skip: !port }, async () => {
  assert.deepEqual((await api("teacher", "/subjects?term=first")).body.subjects, []);
  assert.deepEqual((await api("teacher", "/subjects?term=second")).body.subjects.map((item) => item.id), [1]);
  assert.deepEqual((await api("student", "/subjects?term=first")).body.subjects.map((item) => item.id), [1]);
  assert.equal((await api("student", "/subjects?term=invalid")).status, 400);
  assert.equal((await api("teacher", "/results/1")).status, 404);
  assert.equal((await api("teacher2", "/results/1")).status, 200);
  const body = { enrollment_id: 1, subject_id: 1, term: "first", assignment_score: 10, test_score: 10, exam_score: 30 };
  assert.equal((await api("teacher", "/results", { method: "POST", body: JSON.stringify(body) })).status, 404);
  assert.equal((await api("teacher2", "/results", { method: "POST", body: JSON.stringify(body) })).status, 201);
  assert.equal((await api("teacher2", "/results/1", {
    method: "PUT", body: JSON.stringify({ ...body, term: "second" }),
  })).status, 404);
});

test("students and admins enroll students in classes and individual subjects with term boundaries", { skip: !port }, async () => {
  await pool.query(`INSERT INTO users (id, email, password_hash, role) VALUES (7, 'student3@test.invalid', 'x', 'student')`);
  await pool.query(`INSERT INTO students (id, user_id, admission_no, first_name, last_name) VALUES (3, 7, 'S3', 'Student', 'Three')`);
  await pool.query(`INSERT INTO classes (id, name, academic_year) VALUES (3, 'C', '2026/2027')`);
  tokens.student3 = jwt.sign({ sub: 7 }, process.env.JWT_SECRET);
  const post = (body) => ({ method: "POST", body: JSON.stringify(body) });

  assert.equal((await api("student3", "/students")).status, 403);
  assert.equal((await api("student3", "/students/3/enrollments", post({ class_id: 999 }))).status, 404);
  assert.deepEqual((await api("student3", "/subjects")).body.subjects, []);
  const concurrent = await Promise.all([
    api("admin", "/students/3/enrollments", post({ class_id: 1 })),
    api("admin", "/students/3/enrollments", post({ class_id: 2 })),
  ]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
  const created = concurrent.find((r) => r.status === 201).body.enrollment;
  assert.equal((await api("admin", "/students/3/enrollments", post({ class_id: 3 }))).status, 201);
  const enrollmentPage = await api("student3", "/students/3/enrollments?page=2&limit=1");
  assert.equal(enrollmentPage.body.enrollments.length, 1);
  assert.equal(enrollmentPage.body.pagination.total, 2);
  assert.equal((await api("admin", "/classes/3", {
    method: "PUT", body: JSON.stringify({ name: "C", academic_year: "2025/2026", form_teacher_id: null }),
  })).status, 409);

  const subjectId = created.class_id === 1 ? 1 : 2;
  const endpoint = `/students/3/enrollments/${created.id}/subjects`;
  const availableEndpoint = `/students/3/enrollments/${created.id}/available-subjects`;
  const result = { enrollment_id: created.id, subject_id: subjectId, term: "first", assignment_score: 10, test_score: 10, exam_score: 30 };
  assert.deepEqual((await api("student3", endpoint)).body.subjects, []);
  assert.ok((await api("student3", availableEndpoint)).body.subjects.some(
    (subject) => subject.subject_id === subjectId && subject.term === "first",
  ));
  const availablePage = await api("student3", `${availableEndpoint}?page=2&limit=1`);
  assert.equal(availablePage.body.subjects.length, 1);
  assert.equal(availablePage.body.pagination.total, 3);
  assert.equal((await api("student", endpoint)).status, 403);
  const adminCreated = await api("admin", "/results", post({ ...result, assignment_score: 15 }));
  assert.equal(adminCreated.status, 201);
  assert.equal(adminCreated.body.result.recorded_by, 1);
  assert.equal((await api("teacher2", "/results", post(result))).status, 404);
  assert.equal((await api("admin", endpoint, post({ subject_id: subjectId === 1 ? 2 : 1, term: "first" }))).status, 404);
  assert.equal((await api("admin", `/students/2/enrollments/${created.id}/subjects`, post({ subject_id: subjectId, term: "first" }))).status, 404);
  const optionsBeforeSubjectChoice = (await api("teacher2", "/results/options")).body.options;
  assert.ok(optionsBeforeSubjectChoice.some(
    (item) => item.enrollment_id === created.id && item.subject_id === subjectId && item.term === "first",
  ));
  const saved = await api("teacher2", "/results", post(result));
  assert.equal(saved.status, 201);
  assert.equal((await api("student3", `/results/${saved.body.result.id}`)).status, 200);
  assert.equal((await api("student3", endpoint, post({ subject_id: subjectId, term: "first" }))).status, 204);
  assert.equal((await api("admin", endpoint, post({ subject_id: subjectId, term: "first" }))).status, 409);
  assert.ok((await api("student3", endpoint)).body.subjects.some(
    (subject) => subject.subject_id === subjectId && subject.term === "first",
  ));
  const enrolledSubjectPage = await api("student3", `${endpoint}?page=1&limit=1`);
  assert.equal(enrolledSubjectPage.body.subjects.length, 1);
  assert.equal(enrolledSubjectPage.body.pagination.total, 1);
  assert.ok(!(await api("student3", availableEndpoint)).body.subjects.some(
    (subject) => subject.subject_id === subjectId && subject.term === "first",
  ));
  assert.deepEqual((await api("student3", "/subjects?term=first")).body.subjects.map((s) => s.id), [subjectId]);
  assert.deepEqual((await api("student3", "/subjects?term=second")).body.subjects, []);
  assert.equal((await api("student3", "/results/options")).status, 403);
  assert.equal((await api("admin", "/results/options")).status, 200);
  assert.ok((await api("admin", "/results/options")).body.options.some(
    (item) => item.enrollment_id === created.id && item.subject_id === subjectId && item.term === "first",
  ));
  const options = (await api("teacher2", "/results/options")).body.options;
  assert.ok(options.some((item) => item.enrollment_id === created.id && item.subject_id === subjectId && item.term === "first"));
  const optionsPage = await api("teacher2", "/results/options?page=1&limit=1");
  assert.equal(optionsPage.body.options.length, 1);
  assert.equal(optionsPage.body.pagination.limit, 1);
  const otherTeacherOptions = (await api("teacher", "/results/options")).body.options;
  assert.ok(!otherTeacherOptions.some((item) => item.enrollment_id === created.id && item.subject_id === subjectId && item.term === "first"));
  assert.equal((await api("teacher2", "/results", post(result))).status, 409);
  const update = { method: "PUT", body: JSON.stringify({ ...result, exam_score: 45, recorded_by: 1 }) };
  const adminUpdated = await api("admin", `/results/${saved.body.result.id}`, update);
  assert.equal(adminUpdated.status, 200);
  assert.equal(adminUpdated.body.result.recorded_by, 1);
  assert.equal(adminUpdated.body.result.total_score, 65);
  assert.equal((await api("student3", `/results/${saved.body.result.id}`, update)).status, 403);
  assert.equal((await api("teacher", `/results/${saved.body.result.id}`, update)).status, 404);
  const updated = await api("teacher2", `/results/${saved.body.result.id}`, update);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.result.recorded_by, 5);
  assert.equal(updated.body.result.total_score, 65);
  assert.equal((await api("admin", `/results/${saved.body.result.id}`, { method: "DELETE" })).status, 204);
  assert.equal((await api("student3", `/results/${saved.body.result.id}`, { method: "DELETE" })).status, 403);
  assert.equal((await api("teacher", `/results/${saved.body.result.id}`, { method: "DELETE" })).status, 404);
  assert.equal((await api("teacher2", `/results/${saved.body.result.id}`, { method: "DELETE" })).status, 404);
  assert.equal((await api("student3", `/results/${saved.body.result.id}`)).status, 404);
  assert.equal((await api("teacher2", "/results", post({ ...result, term: "second" }))).status, 404);
  assert.deepEqual((await api("admin", endpoint)).body.subjects.map((s) => [s.subject_id, s.term]), [[subjectId, "first"]]);
  await pool.execute("UPDATE enrollments SET status = 'completed' WHERE id = ?", [created.id]);
  assert.equal((await api("admin", endpoint, post({ subject_id: subjectId, term: "second" }))).status, 404);
  assert.deepEqual((await api("student3", "/subjects?term=first")).body.subjects.map((s) => s.id), [subjectId]);
});
