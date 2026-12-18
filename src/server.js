require("./config/env").loadEnv();

const express = require("express");
const cors = require("cors");
const { successResponse } = require("./util");

const authRoutes = require("./routes/auth.routes");
const studentRoutes = require("./routes/student.routes");
const subjectRoutes = require("./routes/subject.routes");
const classRoutes = require("./routes/class.routes");
const resultRoutes = require("./routes/result.routes");
const teacherRoutes = require("./routes/teacher.routes");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/students", studentRoutes);
app.use("/subjects", subjectRoutes);
app.use("/classes", classRoutes);
app.use("/results", resultRoutes);
app.use("/teachers", teacherRoutes);

app.get("/health", (_request, response) => {
  successResponse(response, "Student management backend is running.");
});

app.use(require("./util").errorHandler);

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on PORT ${PORT}`);
});
