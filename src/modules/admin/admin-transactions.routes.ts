import { Router } from "express";

import { getTransactions } from "./admin-transactions.controller.js";

const adminTransactionRoutes = Router();

adminTransactionRoutes.get("/", getTransactions);

export default adminTransactionRoutes;
