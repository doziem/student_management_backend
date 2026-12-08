const { pool } = require("../config/db");

const CLASS_COLUMNS =
    "id, name, academic_year, form_teacher_id, created_at, updated_at";

const getClasses = () =>
    pool.execute(
        `SELECT ${CLASS_COLUMNS} FROM classes ORDER BY academic_year DESC, name`,
    );

const getClassById = (id) =>
    pool.execute(
        `SELECT ${CLASS_COLUMNS} FROM classes WHERE id = ?`,
        [id],
    );

const createClass = (name, academicYear, formTeacherId) =>
    pool.execute(
        "INSERT INTO classes (name, academic_year, form_teacher_id) VALUES (?, ?, ?)",
        [name, academicYear, formTeacherId],
    );

const updateClass = (id, name, academicYear, formTeacherId) =>
    pool.execute(
        "UPDATE classes SET name = ?, academic_year = ?, form_teacher_id = ? WHERE id = ?",
        [name, academicYear, formTeacherId, id],
    );

const deleteClass = (id) =>
    pool.execute("DELETE FROM classes WHERE id = ?", [id]);

module.exports = {
    getClasses,
    getClassById,
    createClass,
    updateClass,
    deleteClass,
};
