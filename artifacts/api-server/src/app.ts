import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import router from "./routes";
import { logger } from "./lib/logger";
import { isRequestOriginAllowed } from "./lib/originPolicy";
import { warnIfDevTestLoginMisconfigured } from "./lib/devTestLoginGuard";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";

const app: Express = express();
app.set("trust proxy", 1);
warnIfDevTestLoginMisconfigured();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(helmet({ contentSecurityPolicy: false }));
const nativeAppOrigins = new Set([
  "capacitor://localhost",
  "https://localhost",
  "http://localhost",
  "ionic://localhost",
]);
const publicAppOrigin = new URL(
  process.env.QWORX_PUBLIC_URL ?? "https://qworx-restore.replit.app",
).origin;
const allowedOrigins = new Set([publicAppOrigin, ...nativeAppOrigins]);

app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

app.use((req, res, next) => {
  const origin = req.get("origin");
  if (
    isRequestOriginAllowed(
      origin,
      allowedOrigins,
      process.env.NODE_ENV === "development",
    )
  ) {
    next();
    return;
  }

  res.status(403).json({ error: "Origin is not allowed" });
});

app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      callback(
        null,
        process.env.NODE_ENV === "development" ||
          (origin !== undefined && allowedOrigins.has(origin)),
      );
    },
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

app.use("/api", router);

export default app;
