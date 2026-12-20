
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import cors from "cors";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";
import managerBookingRoutes from "./modules/bookings/bookings.manager.routes.js";
import bookingRoutes from "./modules/bookings/bookings.routes.js";
import contactRoutes from "./modules/contact/contact.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import assistantRoutes from "./modules/assistant/assistant.routes.js";
import managerRoutes from "./modules/manager/manager.routes.js";
import paymentRoutes from "./modules/payments/payments.routes.js";
import reviewRoutes from "./modules/reviews/reviews.routes.js";
import healthRoutes from "./modules/health/health.routes.js";
import managerPackageRoutes from "./modules/packages/packages.manager.routes.js";
import packageRoutes from "./modules/packages/packages.routes.js";


export function createApp() {
  const app = express();

  app.use(cors({ origin: config.cors.origin }));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/", (_req: Request, res: Response) => {
    res.json({
      success: true,
      message: "Cate-Pro API is runningiausdhfdfhkljdfhdks",
      apiPrefix: config.apiPrefix,
    });
  });

  app.use(`${config.apiPrefix}/health`, healthRoutes);
  app.use(`${config.apiPrefix}/packages`, packageRoutes);
  app.use(`${config.apiPrefix}/manager/packages`, managerPackageRoutes);
  app.use(`${config.apiPrefix}/bookings`, bookingRoutes);
  app.use(`${config.apiPrefix}/contact`, contactRoutes);
  app.use(`${config.apiPrefix}/manager/bookings`, managerBookingRoutes);
  app.use(`${config.apiPrefix}/manager`, managerRoutes);
  app.use(`${config.apiPrefix}/admin`, adminRoutes);
  app.use(`${config.apiPrefix}/payments`, paymentRoutes);
  app.use(`${config.apiPrefix}/assistant`, assistantRoutes);
  app.use(`${config.apiPrefix}/reviews`, reviewRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Vercel-er Express preset default export khuje pai - tai ready app-o export kori।
// (listen kori na - server.ts-i listen kore।)
export default createApp();
