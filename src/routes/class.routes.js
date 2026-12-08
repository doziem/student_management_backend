const { Router } = require("express");
const {
    getClasses,
    getClass,
    createClass,
    updateClass,
    deleteClass,
} = require("../controller/class.controller");
const { classSchema } = require("../model/class.schema");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate);

router.get("/", getClasses);
router.get("/:id", getClass);
router.post("/", authorize("admin"), validateBody(classSchema), createClass);
router.put("/:id", authorize("admin"), validateBody(classSchema), updateClass);
router.delete("/:id", authorize("admin"), deleteClass);

module.exports = router;
