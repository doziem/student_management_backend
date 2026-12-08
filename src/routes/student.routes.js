const { Router } = require("express");
const { enrollStudent } = require("../controller/student.controller");
const { enrollmentSchema } = require("../model/register.schema");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.post(  "/:studentId/enrollments", authenticate, authorize("admin"),  validateBody(enrollmentSchema), enrollStudent,);

module.exports = router;
