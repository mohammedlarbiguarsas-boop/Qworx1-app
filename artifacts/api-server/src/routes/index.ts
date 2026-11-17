import { Router, type IRouter } from "express";
import healthRouter from "./health";
import qworxRouter from "./qworx";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(qworxRouter);

export default router;
