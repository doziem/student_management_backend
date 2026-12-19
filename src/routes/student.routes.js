const { Router } = require("express");
const {
  enrollStudent,
  getStudents,
  getEnrollments,
  getStudentSubjects,
  getAvailableSubjects,
  enrollSubject,
} = require("../controller/student.controller");
const { enrollmentSchema } = require("../model/register.schema");
const { z } = require("zod");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validateBody } = require("../util");

const router = Router();

router.use(authenticate);
router.get("/", authorize("admin"), getStudents);
router.get("/:studentId/enrollments", authorize("admin", "student"), getEnrollments);
router.post("/:studentId/enrollments", authorize("admin", "student"), validateBody(enrollmentSchema), enrollStudent);
router.get("/:studentId/enrollments/:enrollmentId/subjects", authorize("admin", "student"), getStudentSubjects);
router.get(
  "/:studentId/enrollments/:enrollmentId/available-subjects",
  authorize("admin", "student"),
  getAvailableSubjects,
);
router.post("/:studentId/enrollments/:enrollmentId/subjects", authorize("admin", "student"), validateBody(z.object({
  subject_id: z.number().int().positive(),
  term: z.enum(["first", "second", "third"]),
}).strict()), enrollSubject);

module.exports = router;
