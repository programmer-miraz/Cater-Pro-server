import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  changeUserRole,
  getCustomers,
  getManagers,
  getOverview,
} from "./admin.controller.js";

const adminRoutes = Router();

// Shudhu authenticated admin - customer/manager 403 pabe।
adminRoutes.use(requireAuth, requireRole("admin"));

adminRoutes.get("/overview", getOverview);
adminRoutes.get("/managers", getManagers);
adminRoutes.get("/customers", getCustomers);
adminRoutes.patch("/users/:id/role", changeUserRole);

export default adminRoutes;
