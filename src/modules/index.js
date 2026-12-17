import { Router } from "express";
import { healthRoutes } from "./health/index.js";

const router = Router();

// Naya module banar por: import kore ami ekta line add koro.
// Udahoron: router.use("/users", userRoutes);
router.use("/health", healthRoutes);

export default router;
