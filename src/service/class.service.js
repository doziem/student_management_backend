const { AppError } = require("../util");
const classRepository = require("../repository/class.repository");
const { getSearchPattern } = require("../util/search");
const { getPagination, paginationMetadata } = require("../util/pagination");

const getClasses = async (req) => {
    const searchPattern = getSearchPattern(req.query.search);
    const pagination = getPagination(req.query);
    const [[result]] = await classRepository.getVisibleClasses(
        req.user,
        undefined,
        searchPattern,
        pagination,
    );
    return { rows: result.rows, pagination: paginationMetadata(pagination, result.total) };
};

const getClass = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid class ID", 400);
    }

    const [rows] = await classRepository.getVisibleClasses(req.user, id);
    if (!rows[0]) throw new AppError("Class not found", 404);
    return rows[0];
};

const createClass = async (req) => {
    try {
        const [result] = await classRepository.createClass(
            req.body.name,
            req.body.academic_year,
            req.body.form_teacher_id ?? null,
        );
        const [rows] = await classRepository.getClassById(result.insertId);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A class with this name already exists for the academic year", 409);
        }
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            throw new AppError("Form teacher not found", 404);
        }
        throw error;
    }
};

const updateClass = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid class ID", 400);
    }

    try {
        const [result] = await classRepository.updateClass(
            id,
            req.body.name,
            req.body.academic_year,
            req.body.form_teacher_id ?? null,
        );
        if (result.affectedRows === 0) throw new AppError("Class not found", 404);

        const [rows] = await classRepository.getClassById(id);
        return rows[0];
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            throw new AppError("A class with this name already exists for the academic year", 409);
        }
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            throw new AppError("Form teacher not found", 404);
        }
        throw error;
    }
};

const deleteClass = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid class ID", 400);
    }

    const [result] = await classRepository.deleteClass(id);
    if (result.affectedRows === 0) throw new AppError("Class not found", 404);
    return null;
};

const getClassSubjects = async (req) => {
    const classData = await getClass(req);
    const pagination = getPagination(req.query);
    const [[result]] = await classRepository.getClassSubjects(classData.id, pagination);
    return { rows: result.rows, pagination: paginationMetadata(pagination, result.total) };
};

const assignSubject = async (req) => {
    const classId = Number(req.params.id);
    const subjectId = Number(req.params.subjectId);
    if (!Number.isSafeInteger(classId) || classId < 1 ||
        !Number.isSafeInteger(subjectId) || subjectId < 1) {
        throw new AppError("Invalid class or subject ID", 400);
    }

    try {
        await classRepository.assignSubject(classId, subjectId, req.body.teacher_id, req.body.term);
    } catch (error) {
        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            throw new AppError("Class, subject, or teacher not found", 404);
        }
        throw error;
    }
};

module.exports = {
    getClasses, getClass, createClass, updateClass, deleteClass,
    getClassSubjects, assignSubject,
};
