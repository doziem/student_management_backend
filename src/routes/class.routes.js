const { Router } = require("express");
const {
    getClasses,
    getClass,
    createClass,
    updateClass,
    deleteClass,
    getClassSubjects,
    assignSubject,
} = require("../controller/class.controller");
const { classSchema } = require("../model/class.schema");
const { z } = require("zod");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate);

router.get("/", getClasses);
router.get("/:id/subjects", authorize("admin", "teacher", "student"), getClassSubjects);
router.put(
    "/:id/subjects/:subjectId",
    authorize("admin"),
    validateBody(z.object({
        teacher_id: z.number().int().positive(),
        term: z.enum(["first", "second", "third"]),
    }).strict()),
    assignSubject,
);
router.get("/:id", getClass);
router.post("/", authorize("admin"), validateBody(classSchema), createClass);
router.put("/:id", authorize("admin"), validateBody(classSchema), updateClass);
router.delete("/:id", authorize("admin"), deleteClass);

module.exports = router;
