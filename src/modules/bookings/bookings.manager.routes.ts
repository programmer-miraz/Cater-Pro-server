import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  getManagerBookingHandler,
  getManagerBookings,
  updateManagerBookingStatusHandler,
} from "./bookings.controller.js";

const managerBookingRoutes = Router();

// Shudhu authenticated manager - customer/admin 403 pabe.
managerBookingRoutes.use(requireAuth, requireRole("manager"));

managerBookingRoutes.get("/", getManagerBookings);
managerBookingRoutes.get("/:id", getManagerBookingHandler);
managerBookingRoutes.patch("/:id/status", updateManagerBookingStatusHandler);

export default managerBookingRoutes;
