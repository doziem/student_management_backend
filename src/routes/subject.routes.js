const { Router } = require("express");
const {
    getSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
} = require("../controller/subject.controller");
const { subjectSchema } = require("../model/subject.schema");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate);

router.get("/", getSubjects);
router.get("/:id", getSubject);
router.post("/", authorize("admin"), validateBody(subjectSchema), createSubject);
router.put("/:id", authorize("admin"), validateBody(subjectSchema), updateSubject);
router.delete("/:id", authorize("admin"), deleteSubject);

module.exports = router;
