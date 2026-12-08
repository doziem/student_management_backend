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
    createSubject,
    updateSubject,
    deleteSubject,
};
