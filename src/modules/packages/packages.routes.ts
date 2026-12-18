import { Router } from "express";
import { getCategories, getPackage, getPackages } from "./packages.controller.js";

const packageRoutes = Router();

// Public - login charao package dekha jabe.
packageRoutes.get("/", getPackages);
packageRoutes.get("/categories", getCategories);
packageRoutes.get("/:id", getPackage);

export default packageRoutes;
