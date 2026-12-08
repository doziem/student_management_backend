const { pool } = require("../config/db");

const RESULT_COLUMNS = `
    id, enrollment_id, subject_id, term, exam_type,
    score, max_score, remarks, recorded_by, created_at, updated_at
`;

const getResults = () =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results ORDER BY created_at DESC`);

const getResultById = (id) =>
    pool.execute(`SELECT ${RESULT_COLUMNS} FROM results WHERE id = ?`, [id]);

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
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [enrollmentId, subjectId, term, examType, score, maxScore, remarks, recordedBy],
    );

const updateResult = (id,
    { enrollmentId, subjectId, term, examType, score, maxScore, remarks, recordedBy },
) => pool.execute(
        `UPDATE results SET
            enrollment_id = ?, subject_id = ?, term = ?, exam_type = ?,
            score = ?, max_score = ?, remarks = ?, recorded_by = ?
         WHERE id = ?`,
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
    createResult,
    updateResult,
    deleteResult,
};
