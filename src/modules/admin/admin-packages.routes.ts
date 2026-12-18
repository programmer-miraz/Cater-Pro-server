import { Router } from "express";

import {
  changeApproval,
  changeVisibility,
  getPackage,
  getPackages,
  removePackage,
} from "./admin-packages.controller.js";

const adminPackageRoutes = Router();

adminPackageRoutes.get("/", getPackages);
adminPackageRoutes.get("/:id", getPackage);
adminPackageRoutes.patch("/:id/approval", changeApproval);
adminPackageRoutes.patch("/:id/visibility", changeVisibility);
adminPackageRoutes.delete("/:id", removePackage);

export default adminPackageRoutes;
