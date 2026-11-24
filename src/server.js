const express = require("express");
const { successResponse } = require("./util");

require("dotenv").config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json());

app.get("/health", (_request, response) => {
  successResponse(response, "Student management backend is running.");
});

const server = app.listen(PORT, () => {
  console.log(`Server listening on PORT ${PORT}`);
});
