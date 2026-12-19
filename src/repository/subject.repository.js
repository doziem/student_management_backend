const { pool } = require("../config/db");
const { paginateQuery } = require("./pagination");

const SUBJECT_COLUMNS =
    "id, name, code, term, created_at, updated_at";

const getSubjects = () =>
    pool.execute(
        `SELECT ${SUBJECT_COLUMNS} FROM subjects ORDER BY name`,
    );

const getSubjectById = (id) =>
    pool.execute(
        `SELECT ${SUBJECT_COLUMNS} FROM subjects WHERE id = ?`,
        [id],
    );

const getVisibleSubjects = (user, id, term, searchPattern, pagination) => {
    const params = [];
    let access;
    if (user.role === "admin") {
        access = term
            ? "EXISTS (SELECT 1 FROM class_subjects cs WHERE cs.subject_id = s.id AND cs.term = ?)"
            : "1 = 1";
        if (term) params.push(term);
    } else if (user.role === "student") {
        access = `EXISTS (SELECT 1 FROM student_subjects ss
            JOIN enrollments e ON e.id = ss.enrollment_id
            WHERE ss.subject_id = s.id AND e.student_id = ?${term ? " AND ss.term = ?" : ""})`;
        params.push(user.student_id);
        if (term) params.push(term);
    } else if (user.role === "teacher") {
        access = `EXISTS (SELECT 1 FROM class_subjects cs WHERE cs.subject_id = s.id AND cs.teacher_id = ?${term ? " AND cs.term = ?" : ""})`;
        params.push(user.teacher_id);
        if (term) params.push(term);
    } else {
        throw new Error("Unsupported user role");
    }
    const search = searchPattern === undefined
        ? ""
        : " AND (s.name LIKE ? ESCAPE '!' OR s.code LIKE ? ESCAPE '!')";
    if (searchPattern !== undefined) params.push(searchPattern, searchPattern);
    if (id !== undefined) params.push(id);
    const where = `FROM subjects s WHERE ${access}${search}${id !== undefined ? " AND s.id = ?" : ""}`;
    const select = `SELECT s.id, s.name, s.code, s.term, s.created_at, s.updated_at
         ${where} ORDER BY s.name`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, params, pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select, params);
};

const createSubject = (name, code, term) =>
    pool.execute(
        "INSERT INTO subjects (name, code, term) VALUES (?, ?, ?)",
        [name, code, term],
    );

const updateSubject = (id, name, code, term) =>
    pool.execute(
        "UPDATE subjects SET name = ?, code = ?, term = ? WHERE id = ?",
        [name, code, term, id],
    );

const deleteSubject = (id) =>
    pool.execute("DELETE FROM subjects WHERE id = ?", [id]);

module.exports = {
    getSubjects,
    getSubjectById,
    getVisibleSubjects,
    createSubject,
    updateSubject,
    deleteSubject,
};
