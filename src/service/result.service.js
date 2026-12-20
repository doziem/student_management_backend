const { AppError } = require("../util");
const resultRepository = require("../repository/result.repository");
const { getSearchPattern } = require("../util/search");
const { getPagination, paginationMetadata } = require("../util/pagination");

const calculateGrade = (totalScore) => {
    if (totalScore >= 70) return "A";
    if (totalScore >= 60) return "B";
    if (totalScore >= 50) return "C";
    if (totalScore >= 45) return "D";
    if (totalScore >= 40) return "E";
    return "F";
};

const roundScore = (score) => Math.round((Number(score) + Number.EPSILON) * 100) / 100;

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
            assignmentScore: req.body.assignment_score ?? 0,
            testScore: req.body.test_score ?? 0,
            examScore: req.body.exam_score ?? 0,
            totalScore: roundScore(
                (req.body.assignment_score ?? 0)
                + (req.body.test_score ?? 0)
                + (req.body.exam_score ?? 0),
            ),
            remarks: req.body.remarks ?? null,
            recordedBy: req.user.id,
        };
        values.grade = calculateGrade(values.totalScore);
        const [created] = req.user.role === "admin"
            ? await resultRepository.createAdminResult(values)
            : await resultRepository.createTeacherResult(values, req.user.teacher_id);
        if (created.affectedRows === 0) throw new AppError("Enrollment or subject not found", 404);
        const [rows] = await resultRepository.getVisibleResults(req.user, created.insertId);
        if (!rows[0]) throw new AppError("Result not found", 404);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A result already exists for this enrollment, subject, and term", 409);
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
            assignmentScore: req.body.assignment_score ?? 0,
            testScore: req.body.test_score ?? 0,
            examScore: req.body.exam_score ?? 0,
            totalScore: roundScore(
                (req.body.assignment_score ?? 0)
                + (req.body.test_score ?? 0)
                + (req.body.exam_score ?? 0),
            ),
            remarks: req.body.remarks ?? null,
            recordedBy: req.user.id,
        };
        values.grade = calculateGrade(values.totalScore);
        const [updated] = req.user.role === "admin"
            ? await resultRepository.updateAdminResult(id, values)
            : await resultRepository.updateTeacherResult(id, values, req.user.teacher_id);
        if (updated.affectedRows === 0) throw new AppError("Result not found", 404);

        const [rows] = await resultRepository.getVisibleResults(req.user, id);
        if (!rows[0]) throw new AppError("Result not found", 404);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A result already exists for this enrollment, subject, and term", 409);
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
