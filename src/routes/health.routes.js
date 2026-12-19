const { Router } = require("express");
const { pool } = require("../config/db");
const logger = require("../util/logger/logger");

const createHealthRouter = (databasePool = pool, healthLogger = logger) => {
  const router = Router();

  router.get("/", async (_request, response) => {
    try {
      await databasePool.query("SELECT 1");
      return response.status(200).json({
        success: true,
        data: { status: "ok", database: "connected" },
      });
    } catch (error) {
      healthLogger.error({ err: error }, "Database health check failed");
      return response.status(503).json({
        success: false,
        message: "Database unavailable",
      });
    }
  });

  router.get("/live", (_request, response) =>
    response.status(200).json({
      success: true,
      data: { status: "ok" },
    }),
  );

  return router;
};

module.exports = createHealthRouter;
