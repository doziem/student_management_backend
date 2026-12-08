const { AppError } = require("../util");
const resultRepository = require("../repository/result.repository");

const getResults = async () => {
    const [rows] = await resultRepository.getResults();
    return rows;
};

const getResult = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid result ID", 400);
    }

    const [rows] = await resultRepository.getResultById(id);
    if (!rows[0]) throw new AppError("Result not found", 404);
    return rows[0];
};

const createResult = async (req) => {
    const recordedBy = req.body.recorded_by ?? req.user?.id ?? null;

    try {
        const [created] = await resultRepository.createResult({
            enrollmentId: req.body.enrollment_id,
            subjectId: req.body.subject_id,
            term: req.body.term,
            examType: req.body.exam_type,
            score: req.body.score,
            maxScore: req.body.max_score,
            remarks: req.body.remarks ?? null,
            recordedBy,
        });
        const [rows] = await resultRepository.getResultById(created.insertId);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A result already exists for this enrollment, subject, term, and exam type", 409);
        }
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            throw new AppError("Enrollment, subject, or recorded-by user was not found", 404);
        }
        throw error;
    }
};

const updateResult = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid result ID", 400);
    }

    const recordedBy = req.body.recorded_by ?? req.user?.id ?? null;

    try {
        const [updated] = await resultRepository.updateResult(id, {
            enrollmentId: req.body.enrollment_id,
            subjectId: req.body.subject_id,
            term: req.body.term,
            examType: req.body.exam_type,
            score: req.body.score,
            maxScore: req.body.max_score,
            remarks: req.body.remarks ?? null,
            recordedBy,
        });
        if (updated.affectedRows === 0) throw new AppError("Result not found", 404);

        const [rows] = await resultRepository.getResultById(id);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A result already exists for this enrollment, subject, term, and exam type", 409);
        }
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            throw new AppError("Enrollment, subject, or recorded-by user was not found", 404);
        }
        throw error;
    }
};

const deleteResult = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid result ID", 400);
    }

    const [deleted] = await resultRepository.deleteResult(id);
    if (deleted.affectedRows === 0) throw new AppError("Result not found", 404);
    return null;
};

module.exports = { getResults, getResult, createResult, updateResult, deleteResult };
