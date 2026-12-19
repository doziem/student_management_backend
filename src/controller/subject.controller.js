const subjectService = require("../service/subject.service");

const getSubjects = async (req, res) => {
    const { rows: subjects, pagination } = await subjectService.getSubjects(req);
    res.json({ subjects, pagination });
};

const getSubject = async (req, res) => {
    const subject = await subjectService.getSubject(req);
    res.json({ subject });
};

const createSubject = async (req, res) => {
    const subject = await subjectService.createSubject(req);
    res.status(201).json({ subject });
};

const updateSubject = async (req, res) => {
    const subject = await subjectService.updateSubject(req);
    res.json({ subject });
};

const deleteSubject = async (req, res) => {
    await subjectService.deleteSubject(req);
    res.status(204).send();
};

module.exports = {
    getSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
};
