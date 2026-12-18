import { Router } from "express";

import { getBooking, getBookings } from "./admin-bookings.controller.js";

const adminBookingRoutes = Router();

adminBookingRoutes.get("/", getBookings);
adminBookingRoutes.get("/:id", getBooking);

export default adminBookingRoutes;
