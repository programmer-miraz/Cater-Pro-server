import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  createManagerPackageHandler,
  deleteManagerPackageHandler,
  getManagerPackageHandler,
  getManagerPackages,
  updateManagerPackageHandler,
} from "./packages.controller.js";

const managerPackageRoutes = Router();

// Shudhu authenticated manager - customer/admin 403 pabe.
managerPackageRoutes.use(requireAuth, requireRole("manager"));

managerPackageRoutes.get("/", getManagerPackages);
managerPackageRoutes.post("/", createManagerPackageHandler);
managerPackageRoutes.get("/:id", getManagerPackageHandler);
managerPackageRoutes.patch("/:id", updateManagerPackageHandler);
managerPackageRoutes.delete("/:id", deleteManagerPackageHandler);

export default managerPackageRoutes;
