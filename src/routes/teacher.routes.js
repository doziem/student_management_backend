const { Router } = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { getTeachers } = require("../repository/teacher.repository");
const { getPagination, paginationMetadata } = require("../util/pagination");

const router = Router();

router.get("/", authenticate, authorize("admin"), async (req, res) => {
  const pagination = getPagination(req.query);
  const [[result]] = await getTeachers(pagination);
  res.json({
    teachers: result.rows,
    pagination: paginationMetadata(pagination, result.total),
  });
});

module.exports = router;
