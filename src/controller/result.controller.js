const resultService = require("../service/result.service");

const getResults = async (req, res) => {
    const results = await resultService.getResults(req);
    res.json({ results });
};

const getResultOptions = async (req, res) => {
    const options = await resultService.getResultOptions(req);
    res.json({ options });
};

const getResult = async (req, res) => {
    const result = await resultService.getResult(req);
    res.json({ result });
};

const createResult = async (req, res) => {
    const result = await resultService.createResult(req);
    res.status(201).json({ result });
};

const updateResult = async (req, res) => {
    const result = await resultService.updateResult(req);
    res.json({ result });
};

const deleteResult = async (req, res) => {
    await resultService.deleteResult(req);
    res.status(204).send();
};

module.exports = { getResults, getResultOptions, getResult, createResult, updateResult, deleteResult };
