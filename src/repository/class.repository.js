const { pool, withTransaction } = require("../config/db");
const { AppError } = require("../util");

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

const getVisibleClasses = (user, id, searchPattern) => {
    const params = [];
    let access;
    if (user.role === "admin") {
        access = "1 = 1";
    } else if (user.role === "student") {
        access = "EXISTS (SELECT 1 FROM enrollments e WHERE e.class_id = c.id AND e.student_id = ?)";
        params.push(user.student_id);
    } else if (user.role === "teacher") {
        access = `(c.form_teacher_id = ? OR EXISTS
            (SELECT 1 FROM class_subjects cs WHERE cs.class_id = c.id AND cs.teacher_id = ?))`;
        params.push(user.teacher_id, user.teacher_id);
    } else {
        throw new Error("Unsupported user role");
    }
    const search = searchPattern === undefined
        ? ""
        : " AND (c.name LIKE ? ESCAPE '!' OR c.academic_year LIKE ? ESCAPE '!')";
    if (searchPattern !== undefined) params.push(searchPattern, searchPattern);
    if (id !== undefined) params.push(id);
    return pool.execute(
        `SELECT c.id, c.name, c.academic_year, c.form_teacher_id, c.created_at, c.updated_at
         FROM classes c WHERE ${access}${search}${id !== undefined ? " AND c.id = ?" : ""}
         ORDER BY c.academic_year DESC, c.name`,
        params,
    );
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

const getClassSubjects = (classId) =>
    pool.execute(
        `SELECT cs.subject_id, cs.teacher_id, cs.term, s.name AS subject_name, s.code AS subject_code,
                t.first_name AS teacher_first_name, t.last_name AS teacher_last_name
         FROM class_subjects cs
         JOIN subjects s ON s.id = cs.subject_id
         LEFT JOIN teachers t ON t.id = cs.teacher_id
         WHERE cs.class_id = ? ORDER BY FIELD(cs.term, 'first', 'second', 'third'), s.name`,
        [classId],
    );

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
