const { pool } = require("../config/db");

const SUBJECT_COLUMNS =
    "id, name, code, created_at, updated_at";

const getSubjects = () =>
    pool.execute(
        `SELECT ${SUBJECT_COLUMNS} FROM subjects ORDER BY name`,
    );

const getSubjectById = (id) =>
    pool.execute(
        `SELECT ${SUBJECT_COLUMNS} FROM subjects WHERE id = ?`,
        [id],
    );

const getVisibleSubjects = (user, id) => {
    const params = [];
    let access;
    if (user.role === "admin") {
        access = "1 = 1";
    } else if (user.role === "student") {
        access = `EXISTS (SELECT 1 FROM class_subjects cs
            JOIN enrollments e ON e.class_id = cs.class_id
            WHERE cs.subject_id = s.id AND e.student_id = ?)`;
        params.push(user.student_id);
    } else if (user.role === "teacher") {
        access = "EXISTS (SELECT 1 FROM class_subjects cs WHERE cs.subject_id = s.id AND cs.teacher_id = ?)";
        params.push(user.teacher_id);
    } else {
        throw new Error("Unsupported user role");
    }
    if (id !== undefined) params.push(id);
    return pool.execute(
        `SELECT s.id, s.name, s.code, s.created_at, s.updated_at
         FROM subjects s WHERE ${access}${id !== undefined ? " AND s.id = ?" : ""}
         ORDER BY s.name`,
        params,
    );
};

const createSubject = (name, code) =>
    pool.execute(
        "INSERT INTO subjects (name, code) VALUES (?, ?)",
        [name, code],
    );

const updateSubject = (id, name, code) =>
    pool.execute(
        "UPDATE subjects SET name = ?, code = ? WHERE id = ?",
        [name, code, id],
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
