import { Router } from "express";

import {
  changeApproval,
  changeVisibility,
  getPackage,
  getPackages,
  removePackage,
  updatePackage,
} from "./admin-packages.controller.js";

const adminPackageRoutes = Router();

adminPackageRoutes.get("/", getPackages);
adminPackageRoutes.get("/:id", getPackage);
adminPackageRoutes.patch("/:id", updatePackage);
adminPackageRoutes.patch("/:id/approval", changeApproval);
adminPackageRoutes.patch("/:id/visibility", changeVisibility);
adminPackageRoutes.delete("/:id", removePackage);

export default adminPackageRoutes;
