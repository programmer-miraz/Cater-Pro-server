import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { getOverview, getTransactions } from "./manager.controller.js";

const managerRoutes = Router();

// Shudhu authenticated manager.
managerRoutes.use(requireAuth, requireRole("manager"));

managerRoutes.get("/overview", getOverview);
managerRoutes.get("/transactions", getTransactions);

export default managerRoutes;
