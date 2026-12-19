import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import adminBookingRoutes from "./admin-bookings.routes.js";
import adminCategoryRoutes from "./admin-categories.routes.js";
import adminPackageRoutes from "./admin-packages.routes.js";
import adminTransactionRoutes from "./admin-transactions.routes.js";
import {
  changeUserRole,
  changeUserStatus,
  getCustomers,
  getManagers,
  getOverview,
  getUserDetails,
} from "./admin.controller.js";

const adminRoutes = Router();

// Shudhu authenticated admin - customer/manager 403 pabe।
adminRoutes.use(requireAuth, requireRole("admin"));

adminRoutes.get("/overview", getOverview);
adminRoutes.get("/managers", getManagers);
adminRoutes.get("/customers", getCustomers);
adminRoutes.patch("/users/:id/role", changeUserRole);
adminRoutes.get("/users/:id", getUserDetails);
adminRoutes.patch("/users/:id/status", changeUserStatus);

// Package approval/visibility management।
adminRoutes.use("/packages", adminPackageRoutes);
// Category CRUD।
adminRoutes.use("/categories", adminCategoryRoutes);
// Sob booking (read-only monitoring)।
adminRoutes.use("/bookings", adminBookingRoutes);
// Sob transaction + revenue।
adminRoutes.use("/transactions", adminTransactionRoutes);

export default adminRoutes;
