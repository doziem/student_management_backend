const { Router } = require("express");
const { login, register } = require("../controller/auth.controller");
const { loginSchema, registrationSchema } = require("../model/register.schema");
const { validateBody } = require("../util");

const router = Router();

router.post("/register", validateBody(registrationSchema), register);
router.post("/login", validateBody(loginSchema), login);

module.exports = router;
