const { AppError } = require("../util");
const subjectRepository = require("../repository/subject.repository");
const { getSearchPattern } = require("../util/search");
const { getPagination, paginationMetadata } = require("../util/pagination");

const getSubjects = async (req) => {
    const { term } = req.query;
    if (term !== undefined && !["first", "second", "third"].includes(term)) {
        throw new AppError("Invalid term", 400);
    }
    const searchPattern = getSearchPattern(req.query.search);
    const pagination = getPagination(req.query);
    const [[result]] = await subjectRepository.getVisibleSubjects(
        req.user,
        undefined,
        term,
        searchPattern,
        pagination,
    );
    return { rows: result.rows, pagination: paginationMetadata(pagination, result.total) };
};

const getSubject = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid subject ID", 400);
    }

    const [rows] = await subjectRepository.getVisibleSubjects(req.user, id);
    if (!rows[0]) throw new AppError("Subject not found", 404);
    return rows[0];
};

const createSubject = async (req) => {
    try {
        const [result] = await subjectRepository.createSubject(
            req.body.name,
            req.body.code,
            req.body.term,
        );
        const [rows] = await subjectRepository.getSubjectById(result.insertId);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("Subject name or code is already in use", 409);
        }
        throw error;
    }
};

const updateSubject = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid subject ID", 400);
    }

    try {
        const [result] = await subjectRepository.updateSubject(
            id,
            req.body.name,
            req.body.code,
            req.body.term,
        );
        if (result.affectedRows === 0) throw new AppError("Subject not found", 404);

        const [rows] = await subjectRepository.getSubjectById(id);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("Subject name or code is already in use", 409);
        }
        throw error;
    }
};

const deleteSubject = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid subject ID", 400);
    }

    const [result] = await subjectRepository.deleteSubject(id);
    if (result.affectedRows === 0) throw new AppError("Subject not found", 404);
    return null;
};

module.exports = {
    getSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
};