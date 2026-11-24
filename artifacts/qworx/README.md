# Qworx

Qworx is a React 19, Vite, TanStack Router, and Tailwind application with a
PostgreSQL-backed API and Clerk authentication. Android and iOS native shells
are managed with Capacitor.

## Web development

From the workspace root:

```sh
pnpm install
pnpm --filter @workspace/qworx run dev
```

## Android

Install Android Studio and its Android SDK, then build and synchronize the
native project:

```sh
pnpm --filter @workspace/qworx run cap:sync:all
pnpm --filter @workspace/qworx run cap:open:android
```

In Android Studio, select the `app` run configuration to test on an emulator or
device. To create a release AAB, use **Build → Generate Signed Bundle / APK**
and configure an Android signing key.

## iOS

iOS builds require macOS with Xcode installed. Build and synchronize the
project, then open it in Xcode:

```sh
pnpm --filter @workspace/qworx run cap:sync:all
pnpm --filter @workspace/qworx run cap:open:ios
```

In Xcode, select the `App` target, configure the Apple Developer team and
signing settings, then archive the app to create an IPA. iOS simulator builds
can be run directly from Xcode.

## API and authentication in native builds

Qworx currently uses TanStack Start's server-rendered production output, which
does not include a standalone `index.html`. Capacitor therefore opens the
published app inside its WebView; the API and Clerk proxy stay on the same
HTTPS origin, and API requests also attach the active Clerk session token.
This requires an internet connection. To use another deployment, set both
`CAPACITOR_SERVER_URL` and `VITE_NATIVE_API_URL` to that deployment's origin
before syncing. The API permits the published app and Capacitor WebView
origins. If using a custom domain, also set `QWORX_PUBLIC_URL` for the API
server so its production CORS allowlist matches the deployed app.

The Vite client assets are generated at `.output/public`. After changing web
code, run `cap:sync:all` again so both native projects receive the latest
assets.
