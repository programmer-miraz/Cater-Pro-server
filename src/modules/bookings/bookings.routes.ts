import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  cancelMyBookingHandler,
  createBookingHandler,
  getMyBookingHandler,
  getMyBookings,
  getMyStatsHandler,
} from "./bookings.controller.js";

const bookingRoutes = Router();

// Ei module-er shob route login + customer role chara cholbe na.
bookingRoutes.use(requireAuth, requireRole("customer"));

bookingRoutes.post("/", createBookingHandler);
bookingRoutes.get("/my", getMyBookings);
bookingRoutes.get("/my/stats", getMyStatsHandler);
bookingRoutes.get("/my/:id", getMyBookingHandler);
bookingRoutes.patch("/my/:id/cancel", cancelMyBookingHandler);

export default bookingRoutes;
