import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entryFile = resolve(projectRoot, ".output/public/index.html");
const publishedAppUrl =
  process.env["CAPACITOR_SERVER_URL"] || "https://qworx-restore.replit.app";

await mkdir(dirname(entryFile), { recursive: true });
await writeFile(
  entryFile,
  `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#FFF7ED" />
    <title>Qworx</title>
  </head>
  <body>
    <main style="min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#FFF7ED;color:#5B3A1E">
      جارٍ فتح Qworx…
    </main>
    <script>window.location.replace(${JSON.stringify(publishedAppUrl)});</script>
  </body>
</html>
`,
  "utf8",
);
