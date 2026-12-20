const { pool } = require("../config/db");
const { paginateQuery } = require("./pagination");

const RESULT_COLUMNS = `
    id, enrollment_id, subject_id, term,
    assignment_score, test_score, exam_score, total_score, grade,
    remarks, recorded_by, created_at, updated_at
`;

const getResults = () =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results ORDER BY created_at DESC`);

const getResultById = (id) =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results WHERE id = ?`, [id]);

const getResultOptions = (teacherId, pagination) => {
    const where = `FROM class_subjects cs
         JOIN classes c ON c.id = cs.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN enrollments e ON e.class_id = cs.class_id
         JOIN students st ON st.id = e.student_id
         WHERE cs.teacher_id = ?`;
    const select = `SELECT e.id AS enrollment_id, c.id AS class_id, c.name AS class_name, c.academic_year,
                s.id AS subject_id, s.name AS subject_name, s.code AS subject_code, cs.term,
                st.first_name AS student_first_name, st.last_name AS student_last_name,
                st.admission_no
         ${where} ORDER BY c.academic_year DESC, c.name, FIELD(cs.term, 'first', 'second', 'third'),
                  s.name, st.last_name, st.first_name, e.id`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [teacherId], pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select, [teacherId]);
};

const getAllResultOptions = (pagination) => {
    const where = `FROM class_subjects cs
         JOIN classes c ON c.id = cs.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN enrollments e ON e.class_id = cs.class_id
         JOIN students st ON st.id = e.student_id`;
    const select = `SELECT e.id AS enrollment_id, c.id AS class_id, c.name AS class_name, c.academic_year,
                s.id AS subject_id, s.name AS subject_name, s.code AS subject_code, cs.term,
                st.first_name AS student_first_name, st.last_name AS student_last_name,
                st.admission_no
         ${where} ORDER BY c.academic_year DESC, c.name, FIELD(cs.term, 'first', 'second', 'third'),
                  s.name, st.last_name, st.first_name, e.id`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [], pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select);
};

const getVisibleResults = (user, id, searchPattern, pagination) => {
    const params = [];
    let access;
    if (user.role === "admin") {
        access = "1 = 1";
    } else if (user.role === "student") {
        access = "e.student_id = ?";
        params.push(user.student_id);
    } else if (user.role === "teacher") {
        access = `EXISTS (SELECT 1 FROM class_subjects cs
            WHERE cs.class_id = e.class_id AND cs.subject_id = r.subject_id
              AND cs.term = r.term AND cs.teacher_id = ?)`;
        params.push(user.teacher_id);
    } else {
        throw new Error("Unsupported user role");
    }
    const search = searchPattern === undefined
        ? ""
        : ` AND (s.name LIKE ? ESCAPE '!' OR c.name LIKE ? ESCAPE '!'
            OR c.academic_year LIKE ? ESCAPE '!' OR st.first_name LIKE ? ESCAPE '!'
            OR st.last_name LIKE ? ESCAPE '!' OR st.admission_no LIKE ? ESCAPE '!'
            OR s.code LIKE ? ESCAPE '!' OR r.term LIKE ? ESCAPE '!'
            OR r.grade LIKE ? ESCAPE '!')`;
    if (searchPattern !== undefined) params.push(...Array(9).fill(searchPattern));
    if (id !== undefined) params.push(id);
    const fromWhere = `FROM results r JOIN enrollments e ON e.id = r.enrollment_id
         JOIN subjects s ON s.id = r.subject_id JOIN classes c ON c.id = e.class_id
         JOIN students st ON st.id = e.student_id
         WHERE ${access}${search}${id !== undefined ? " AND r.id = ?" : ""}`;
    const select = `SELECT r.id, r.enrollment_id, r.subject_id, r.term,
                r.assignment_score, r.test_score, r.exam_score, r.total_score, r.grade,
                r.remarks, r.recorded_by, r.created_at, r.updated_at,
                s.name AS subject_name, s.code AS subject_code, c.name AS class_name, c.academic_year,
                st.admission_no, st.first_name AS student_first_name, st.last_name AS student_last_name,
                CONCAT(st.first_name, ' ', st.last_name) AS student_name
         ${fromWhere} ORDER BY r.created_at DESC, r.id DESC`;
    if (pagination) {
        return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${fromWhere}`, params, pagination)
            .then(({ rows, total }) => [{ rows, total }]);
    }
    return pool.execute(select, params);
};

const createTeacherResult = (values, teacherId) =>
    pool.execute(
        `INSERT INTO results (enrollment_id, subject_id, term, assignment_score, test_score, exam_score,
                              total_score, grade, remarks, recorded_by)
         SELECT e.id, cs.subject_id, ?, ?, ?, ?, ?, ?, ?, ?
         FROM enrollments e JOIN class_subjects cs ON cs.class_id = e.class_id
         WHERE e.id = ? AND cs.subject_id = ? AND cs.term = ? AND cs.teacher_id = ?`,
        [values.term, values.assignmentScore, values.testScore, values.examScore,
            values.totalScore, values.grade, values.remarks, values.recordedBy,
            values.enrollmentId, values.subjectId, values.term, teacherId],
    );

const updateTeacherResult = (id, values, teacherId) =>
    pool.execute(
        `UPDATE results r
         JOIN enrollments existing ON existing.id = r.enrollment_id
         JOIN class_subjects current_assignment ON current_assignment.class_id = existing.class_id
             AND current_assignment.subject_id = r.subject_id AND current_assignment.term = r.term
             AND current_assignment.teacher_id = ?
         JOIN enrollments target ON target.id = ?
         JOIN class_subjects target_assignment ON target_assignment.class_id = target.class_id
             AND target_assignment.subject_id = ? AND target_assignment.term = ? AND target_assignment.teacher_id = ?
         SET r.enrollment_id = ?, r.subject_id = ?, r.term = ?,
             r.assignment_score = ?, r.test_score = ?, r.exam_score = ?, r.total_score = ?,
             r.grade = ?, r.remarks = ?, r.recorded_by = ?
         WHERE r.id = ?`,
        [teacherId, values.enrollmentId, values.subjectId, values.term, teacherId,
            values.enrollmentId, values.subjectId, values.term,
            values.assignmentScore, values.testScore, values.examScore, values.totalScore,
            values.grade, values.remarks, values.recordedBy, id],
    );

const deleteTeacherResult = (id, teacherId) =>
    pool.execute(
        `DELETE r FROM results r
         JOIN enrollments e ON e.id = r.enrollment_id
         JOIN class_subjects cs ON cs.class_id = e.class_id AND cs.subject_id = r.subject_id
             AND cs.term = r.term AND cs.teacher_id = ?
         WHERE r.id = ?`,
        [teacherId, id],
    );

const createAdminResult = (values) =>
    pool.execute(
        `INSERT INTO results (enrollment_id, subject_id, term, assignment_score, test_score, exam_score,
                              total_score, grade, remarks, recorded_by)
         SELECT e.id, cs.subject_id, ?, ?, ?, ?, ?, ?, ?, ?
         FROM enrollments e JOIN class_subjects cs ON cs.class_id = e.class_id
         WHERE e.id = ? AND cs.subject_id = ? AND cs.term = ?`,
        [values.term, values.assignmentScore, values.testScore, values.examScore,
            values.totalScore, values.grade, values.remarks, values.recordedBy,
            values.enrollmentId, values.subjectId, values.term],
    );

const updateAdminResult = (id, values) =>
    pool.execute(
        `UPDATE results r
         JOIN enrollments target ON target.id = ?
         JOIN class_subjects target_assignment ON target_assignment.class_id = target.class_id
             AND target_assignment.subject_id = ? AND target_assignment.term = ?
         SET r.enrollment_id = ?, r.subject_id = ?, r.term = ?,
             r.assignment_score = ?, r.test_score = ?, r.exam_score = ?, r.total_score = ?,
             r.grade = ?, r.remarks = ?, r.recorded_by = ?
         WHERE r.id = ?`,
        [values.enrollmentId, values.subjectId, values.term,
            values.enrollmentId, values.subjectId, values.term,
            values.assignmentScore, values.testScore, values.examScore, values.totalScore,
            values.grade, values.remarks, values.recordedBy, id],
    );

const deleteAdminResult = (id) =>
    pool.execute("DELETE FROM results WHERE id = ?", [id]);

module.exports = {
    getResults,
    getResultById,
    getResultOptions,
    getAllResultOptions,
    getVisibleResults,
    createTeacherResult,
    updateTeacherResult,
    deleteTeacherResult,
    createAdminResult,
    updateAdminResult,
    deleteAdminResult,
};
