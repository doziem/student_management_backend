const { Router } = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { getTeachers } = require("../repository/teacher.repository");

const router = Router();

router.get("/", authenticate, authorize("admin"), async (_req, res) => {
  const [teachers] = await getTeachers();
  res.json({ teachers });
});

module.exports = router;
