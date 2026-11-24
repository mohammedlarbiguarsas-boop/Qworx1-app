import { createFileRoute } from "@tanstack/react-router";

import { WorkerMarket } from "./artisan.market";

export const Route = createFileRoute("/workshop-market")({
  head: () => ({
    meta: [
      { title: "Qworx — سوق عمل الورشة" },
      {
        name: "description",
        content: "طلبات الإنتاج وأعمال الورشات المرتبط بها حساب الحرفي.",
      },
    ],
  }),
  component: WorkerMarket,
});
