const { AppError } = require("../util");
const resultRepository = require("../repository/result.repository");
const { getSearchPattern } = require("../util/search");
const { getPagination, paginationMetadata } = require("../util/pagination");

const getResults = async (req) => {
    const searchPattern = getSearchPattern(req.query.search);
    const pagination = getPagination(req.query);
    const [result] = await resultRepository.getVisibleResults(
        req.user,
        undefined,
        searchPattern,
        pagination,
    );
    return { rows: result.rows, pagination: paginationMetadata(pagination, result.total) };
};

const getResultOptions = async (req) => {
    const pagination = getPagination(req.query);
    const [result] = req.user.role === "admin"
        ? await resultRepository.getAllResultOptions(pagination)
        : await resultRepository.getResultOptions(req.user.teacher_id, pagination);
    return { rows: result.rows, pagination: paginationMetadata(pagination, result.total) };
};

const getResult = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid result ID", 400);
    }

    const [rows] = await resultRepository.getVisibleResults(req.user, id);
    if (!rows[0]) throw new AppError("Result not found", 404);
    return rows[0];
};

const createResult = async (req) => {
    try {
        const values = {
            enrollmentId: req.body.enrollment_id,
            subjectId: req.body.subject_id,
            term: req.body.term,
            examType: req.body.exam_type,
            score: req.body.score,
            maxScore: req.body.max_score,
            remarks: req.body.remarks ?? null,
            recordedBy: req.user.id,
        };
        const [created] = req.user.role === "admin"
            ? await resultRepository.createAdminResult(values)
            : await resultRepository.createTeacherResult(values, req.user.teacher_id);
        if (created.affectedRows === 0) throw new AppError("Enrollment or subject not found", 404);
        const [rows] = await resultRepository.getVisibleResults(req.user, created.insertId);
        if (!rows[0]) throw new AppError("Result not found", 404);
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

    try {
        const values = {
            enrollmentId: req.body.enrollment_id,
            subjectId: req.body.subject_id,
            term: req.body.term,
            examType: req.body.exam_type,
            score: req.body.score,
            maxScore: req.body.max_score,
            remarks: req.body.remarks ?? null,
            recordedBy: req.user.id,
        };
        const [updated] = req.user.role === "admin"
            ? await resultRepository.updateAdminResult(id, values)
            : await resultRepository.updateTeacherResult(id, values, req.user.teacher_id);
        if (updated.affectedRows === 0) throw new AppError("Result not found", 404);

        const [rows] = await resultRepository.getVisibleResults(req.user, id);
        if (!rows[0]) throw new AppError("Result not found", 404);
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

    const [deleted] = req.user.role === "admin"
        ? await resultRepository.deleteAdminResult(id)
        : await resultRepository.deleteTeacherResult(id, req.user.teacher_id);
    if (deleted.affectedRows === 0) throw new AppError("Result not found", 404);
    return null;
};

module.exports = { getResults, getResultOptions, getResult, createResult, updateResult, deleteResult };
