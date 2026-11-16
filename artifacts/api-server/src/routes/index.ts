import { Router, type IRouter } from "express";
import healthRouter from "./health";
import qworxRouter from "./qworx";

const router: IRouter = Router();

router.use(healthRouter);
router.use(qworxRouter);

export default router;
