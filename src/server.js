const express = require("express");
const { successResponse } = require("./util");

require("dotenv").config();

const authRoutes = require("./routes/auth.routes");
const studentRoutes = require("./routes/student.routes");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());
app.use("/auth", authRoutes);
app.use("/students", studentRoutes);

app.get("/health", (_request, response) => {
  successResponse(response, "Student management backend is running.");
});

app.use(require("./util").errorHandler);

const server = app.listen(PORT, () => {
  console.log(`Server listening on PORT ${PORT}`);
});
