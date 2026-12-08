const { Router } = require("express");
const { enrollStudent, getStudents, getEnrollments, getStudentSubjects, enrollSubject } = require("../controller/student.controller");
const { enrollmentSchema } = require("../model/register.schema");
const { z } = require("zod");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate, authorize("admin"));
router.get("/", getStudents);
router.get("/:studentId/enrollments", getEnrollments);
router.post("/:studentId/enrollments", validateBody(enrollmentSchema), enrollStudent);
router.get("/:studentId/enrollments/:enrollmentId/subjects", getStudentSubjects);
router.post("/:studentId/enrollments/:enrollmentId/subjects", validateBody(z.object({
  subject_id: z.number().int().positive(),
  term: z.enum(["first", "second", "third"]),
}).strict()), enrollSubject);

module.exports = router;
