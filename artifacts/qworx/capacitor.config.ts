import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.qworx.app",
  appName: "Qworx",
  // TanStack Start's production build is server-rendered and has no standalone
  // index.html, so Capacitor opens the published app while retaining its built
  // assets for native synchronization and future static-shell support.
  webDir: ".output/public",
  server: {
    url: process.env["CAPACITOR_SERVER_URL"] || "https://qworx-restore.replit.app",
    androidScheme: "https",
    iosScheme: "capacitor",
    cleartext: false,
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#FFF7ED",
  },
  android: {
    backgroundColor: "#FFF7ED",
  },
};

export default config;
