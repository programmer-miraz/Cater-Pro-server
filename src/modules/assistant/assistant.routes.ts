import { Router } from "express";

import { chat } from "./assistant.controller.js";

const assistantRoutes = Router();

// Public - guest ar customer dui-i chat korte parbe (rate limited)।
assistantRoutes.post("/chat", chat);

export default assistantRoutes;
