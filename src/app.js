import cors from "cors";
import express from "express";
import { config } from "./config/index.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";
import { requestLogger } from "./middlewares/request-logger.js";
import modules from "./modules/index.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.cors.origin }));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  if (config.env === "development") app.use(requestLogger);

  app.get("/", (req, res) => {
    res.json({
      success: true,
      message: "Cate-Pro API is running",
      apiPrefix: config.apiPrefix,
    });
  });

  app.use(config.apiPrefix, modules);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
