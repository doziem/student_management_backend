const classService = require("../service/class.service");

const getClasses = async (_req, res) => {
    const classes = await classService.getClasses();
    res.json({ classes });
};

const getClass = async (req, res) => {
    const classData = await classService.getClass(req);
    res.json({ class: classData });
};

const createClass = async (req, res) => {
    const classData = await classService.createClass(req);
    res.status(201).json({ class: classData });
};

const updateClass = async (req, res) => {
    const classData = await classService.updateClass(req);
    res.json({ class: classData });
};

const deleteClass = async (req, res) => {
    await classService.deleteClass(req);
    res.status(204).send();
};

module.exports = { getClasses, getClass, createClass, updateClass, deleteClass };
