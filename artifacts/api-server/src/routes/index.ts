import { Router, type IRouter } from "express";
import healthRouter from "./health";
import openaiRouter from "./openai";
import bagsRouter from "./bags";

const router: IRouter = Router();

router.use(healthRouter);
router.use(openaiRouter);
router.use(bagsRouter);

export default router;
