const { AppError } = require("../util");
const classRepository = require("../repository/class.repository");

const getClasses = async () => {
    const [rows] = await classRepository.getClasses();
    return rows;
};

const getClass = async (req) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError("Invalid class ID", 400);
    }

    const [rows] = await classRepository.getClassById(id);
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

module.exports = { getClasses, getClass, createClass, updateClass, deleteClass };
