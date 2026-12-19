import { Router } from "express";

import { requireAuth, requireRole } from "../../middlewares/auth.js";
import {
  createReviewHandler,
  getLatestReviewsHandler,
  getMyBookingReview,
  getReviewsForPackage,
} from "./reviews.controller.js";

const reviewRoutes = Router();

// Public - package review ar homepage testimonials।
reviewRoutes.get("/latest", getLatestReviewsHandler);
reviewRoutes.get("/package/:packageId", getReviewsForPackage);

// Shudhu customer - nijer paid booking review korte parbe।
reviewRoutes.post("/", requireAuth, requireRole("customer"), createReviewHandler);
reviewRoutes.get("/booking/:bookingId", requireAuth, requireRole("customer"), getMyBookingReview);

export default reviewRoutes;
