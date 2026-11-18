import { Router, type IRouter } from "express";
import healthRouter from "./health";
import qworxRouter from "./qworx";
import storageRouter from "./storage";
import messagesRouter from "./messages";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(qworxRouter);
router.use(messagesRouter);

export default router;
