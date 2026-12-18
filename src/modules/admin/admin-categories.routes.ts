import { Router } from "express";

import {
  createCategoryHandler,
  deleteCategoryHandler,
  getCategories,
  updateCategoryHandler,
} from "./admin-categories.controller.js";

const adminCategoryRoutes = Router();

adminCategoryRoutes.get("/", getCategories);
adminCategoryRoutes.post("/", createCategoryHandler);
adminCategoryRoutes.patch("/:id", updateCategoryHandler);
adminCategoryRoutes.delete("/:id", deleteCategoryHandler);

export default adminCategoryRoutes;
