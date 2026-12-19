import { Router } from "express";

import { createContact } from "./contact.controller.js";

const contactRoutes = Router();

// Public - login chara message pathano jabe।
contactRoutes.post("/", createContact);

export default contactRoutes;
