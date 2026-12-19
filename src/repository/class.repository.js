const { pool, withTransaction } = require("../config/db");
const { AppError } = require("../util");
const { paginateQuery } = require("./pagination");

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

const getVisibleClasses = (user, id, searchPattern, pagination) => {
    const params = [];
    if (!["admin", "student", "teacher"].includes(user.role)) {
        throw new Error("Unsupported user role");
    }
    const access = "1 = 1";
    const search = searchPattern === undefined
        ? ""
        : " AND (c.name LIKE ? ESCAPE '!' OR c.academic_year LIKE ? ESCAPE '!')";
    if (searchPattern !== undefined) params.push(searchPattern, searchPattern);
    if (id !== undefined) params.push(id);
    const where = `FROM classes c WHERE ${access}${search}${id !== undefined ? " AND c.id = ?" : ""}`;
    const select = `SELECT c.id, c.name, c.academic_year, c.form_teacher_id, c.created_at, c.updated_at
         ${where} ORDER BY c.academic_year DESC, c.name`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, params, pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select, params);
};

const createClass = (name, academicYear, formTeacherId) =>
    pool.execute(
        "INSERT INTO classes (name, academic_year, form_teacher_id) VALUES (?, ?, ?)",
        [name, academicYear, formTeacherId],
    );

const updateClass = (id, name, academicYear, formTeacherId) =>
    withTransaction(async (conn) => {
        const [classes] = await conn.execute("SELECT academic_year FROM classes WHERE id = ? FOR UPDATE", [id]);
        if (classes.length && classes[0].academic_year !== academicYear) {
            const [active] = await conn.execute(
                "SELECT id FROM enrollments WHERE class_id = ? AND status = 'active' LIMIT 1 FOR UPDATE", [id],
            );
            if (active.length) throw new AppError("Cannot change the academic year of a class with active enrollments", 409);
        }
        return conn.execute(
            "UPDATE classes SET name = ?, academic_year = ?, form_teacher_id = ? WHERE id = ?",
            [name, academicYear, formTeacherId, id],
        );
    });

const deleteClass = (id) =>
    pool.execute("DELETE FROM classes WHERE id = ?", [id]);

const getClassSubjects = (classId, pagination) => {
    const where = `FROM class_subjects cs
         JOIN subjects s ON s.id = cs.subject_id
         LEFT JOIN teachers t ON t.id = cs.teacher_id
         WHERE cs.class_id = ?`;
    const select = `SELECT cs.subject_id, cs.teacher_id, cs.term, s.name AS subject_name, s.code AS subject_code,
                t.first_name AS teacher_first_name, t.last_name AS teacher_last_name
         ${where} ORDER BY FIELD(cs.term, 'first', 'second', 'third'), s.name`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [classId], pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select, [classId]);
};

const assignSubject = (classId, subjectId, teacherId, term) =>
    pool.execute(
        `INSERT INTO class_subjects (class_id, subject_id, teacher_id, term)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE teacher_id = ?`,
        [classId, subjectId, teacherId, term, teacherId],
    );

module.exports = {
    getClasses,
    getClassById,
    getVisibleClasses,
    createClass,
    updateClass,
    deleteClass,
    getClassSubjects,
    assignSubject,
};
