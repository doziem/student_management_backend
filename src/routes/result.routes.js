const { Router } = require("express");
const {
    getResults,
    getResultOptions,
    getResult,
    createResult,
    updateResult,
    deleteResult,
} = require("../controller/result.controller");
const { resultSchema } = require("../model/result.schema");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate);

router.get("/", authorize("admin", "teacher", "student"), getResults);
router.get("/options", authorize("teacher"), getResultOptions);
router.get("/:id", authorize("admin", "teacher", "student"), getResult);
router.post("/", authorize("teacher"), validateBody(resultSchema), createResult);
router.put("/:id", authorize("teacher"), validateBody(resultSchema), updateResult);
router.delete("/:id", authorize("teacher"), deleteResult);

module.exports = router;
