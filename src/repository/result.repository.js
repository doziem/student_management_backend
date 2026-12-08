const { pool } = require("../config/db");

const RESULT_COLUMNS = `
    id, enrollment_id, subject_id, term, exam_type,
    score, max_score, remarks, recorded_by, created_at, updated_at
`;

const getResults = () =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results ORDER BY created_at DESC`);

const getResultById = (id) =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results WHERE id = ?`, [id]);

const getVisibleResults = (user, id) => {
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
    if (id !== undefined) params.push(id);
    return pool.execute(
        `SELECT r.id, r.enrollment_id, r.subject_id, r.term, r.exam_type, r.score,
                r.max_score, r.remarks, r.recorded_by, r.created_at, r.updated_at,
                s.name AS subject_name, c.name AS class_name, c.academic_year,
                st.first_name AS student_first_name, st.last_name AS student_last_name
         FROM results r JOIN enrollments e ON e.id = r.enrollment_id
         JOIN subjects s ON s.id = r.subject_id JOIN classes c ON c.id = e.class_id
         JOIN students st ON st.id = e.student_id
         WHERE ${access}${id !== undefined ? " AND r.id = ?" : ""}
         ORDER BY r.created_at DESC`,
        params,
    );
};

const createTeacherResult = (values, teacherId) =>
    pool.execute(
        `INSERT INTO results (enrollment_id, subject_id, term, exam_type, score, max_score, remarks, recorded_by)
         SELECT e.id, cs.subject_id, ?, ?, ?, ?, ?, ?
         FROM enrollments e JOIN class_subjects cs ON cs.class_id = e.class_id
         JOIN student_subjects ss ON ss.enrollment_id = e.id AND ss.subject_id = cs.subject_id AND ss.term = cs.term
         WHERE e.id = ? AND cs.subject_id = ? AND cs.term = ? AND cs.teacher_id = ?`,
        [values.term, values.examType, values.score, values.maxScore, values.remarks,
            values.recordedBy, values.enrollmentId, values.subjectId, values.term, teacherId],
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
         JOIN student_subjects target_subject ON target_subject.enrollment_id = target.id
             AND target_subject.subject_id = target_assignment.subject_id AND target_subject.term = target_assignment.term
         SET r.enrollment_id = ?, r.subject_id = ?, r.term = ?, r.exam_type = ?,
             r.score = ?, r.max_score = ?, r.remarks = ?, r.recorded_by = ?
         WHERE r.id = ?`,
        [teacherId, values.enrollmentId, values.subjectId, values.term, teacherId,
            values.enrollmentId, values.subjectId, values.term, values.examType,
            values.score, values.maxScore, values.remarks, values.recordedBy, id],
    );

const createResult = ({
    enrollmentId,
    subjectId,
    term,
    examType,
    score,
    maxScore,
    remarks,
    recordedBy,
}) =>
    pool.execute(
        `INSERT INTO results
            (enrollment_id, subject_id, term, exam_type, score, max_score, remarks, recorded_by)
         SELECT enrollment_id, subject_id, term, ?, ?, ?, ?, ?
         FROM student_subjects WHERE enrollment_id = ? AND subject_id = ? AND term = ?`,
        [examType, score, maxScore, remarks, recordedBy, enrollmentId, subjectId, term],
    );

const updateResult = (id,
    { enrollmentId, subjectId, term, examType, score, maxScore, remarks, recordedBy },
) => pool.execute(
        `UPDATE results r
         JOIN student_subjects ss ON ss.enrollment_id = ? AND ss.subject_id = ? AND ss.term = ?
         SET r.enrollment_id = ss.enrollment_id, r.subject_id = ss.subject_id, r.term = ss.term,
            r.exam_type = ?, r.score = ?, r.max_score = ?, r.remarks = ?, r.recorded_by = ?
         WHERE r.id = ?`,
        [
            enrollmentId,
            subjectId,
            term,
            examType,
            score,
            maxScore,
            remarks,
            recordedBy,
            id,
        ],
    );

const deleteResult = (id) =>pool.execute("DELETE FROM results WHERE id = ?", [id]);

module.exports = {
    getResults,
    getResultById,
    getVisibleResults,
    createTeacherResult,
    updateTeacherResult,
    createResult,
    updateResult,
    deleteResult,
};
