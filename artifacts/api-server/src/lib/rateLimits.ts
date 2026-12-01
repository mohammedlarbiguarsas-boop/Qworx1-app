import { rateLimit } from "express-rate-limit";

const commonOptions = {
  standardHeaders: true,
  legacyHeaders: false,
};

export const messageSendRateLimit = rateLimit({
  ...commonOptions,
  windowMs: 60_000,
  limit: 30,
  message: { error: "Too many messages. Please try again shortly." },
});

export const uploadUrlRateLimit = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60_000,
  limit: 30,
  message: { error: "Too many upload requests. Please try again later." },
});

export const trackingRateLimit = rateLimit({
  ...commonOptions,
  windowMs: 15 * 60_000,
  limit: 60,
  message: { error: "Too many tracking requests. Please try again later." },
});

export const qworxStateWriteRateLimit = rateLimit({
  ...commonOptions,
  windowMs: 60_000,
  limit: 60,
  message: { error: "Too many state updates. Please try again shortly." },
});
