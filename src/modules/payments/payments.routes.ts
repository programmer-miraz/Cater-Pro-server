import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { createCheckout, verifyPayment } from "./payments.controller.js";

const paymentRoutes = Router();

// Shudhu authenticated customer - manager/admin ei route use korte parbe na।
paymentRoutes.use(requireAuth, requireRole("customer"));

paymentRoutes.post("/checkout", createCheckout);
paymentRoutes.post("/verify", verifyPayment);

export default paymentRoutes;
