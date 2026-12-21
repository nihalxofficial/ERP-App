# ERP Mobile App

Expo + React Native + TypeScript companion app for the ERP web dashboard. It
reuses the existing ERP APIs, JWT authentication, store-scoped data, and
permission rules without adding tables, routes, or business logic to the
backend.

## Contents

| Topic | Link |
|---|---|
| Quick start | [Quick start](#quick-start) |
| Environment variables | [Environment variables](#environment-variables) |
| Screens | [Screens](#screens) |
| Auth and permissions | [Auth and permissions](#auth-and-permissions) |
| API reuse | [API reuse](#api-reuse) |
| Notifications | [Notifications](#notifications) |
| Backups | [Backups](#backups) |
| Design | [Design](#design) |
| Project structure | [Project structure](#project-structure) |

## Quick start

Requirements: Node.js `22.x`, Expo Go or a development build, and the ERP web
frontend + backend running with HTTPS.

```bash
cd erp-app
npm install
# optional: create .env.local from .env.example
npm start
```

Useful commands:

```bash
npm run android
npm run ios
npm run web
npm run typecheck
npx expo config --type public
```

### Prerequisite on the web auth server

The web frontend at `erp/src/lib/auth.ts` must include the Expo plugin and
trusted app origin:

```ts
import { expo } from "@better-auth/expo";

trustedOrigins: ["erpapp://"],
plugins: [jwt(), expo()],
```

Redeploy the web frontend after that change. No backend changes are required.
The Expo client uses the Better Auth Expo client with SecureStore, fetches a
JWT from `/api/auth/token`, and sends it as `Authorization: Bearer <jwt>` to
the Express API.

## Environment variables

Create `erp-app/.env.local` to match the environment you are testing against.

Local development (the web frontend is at `:3000`, backend at `:5000`):

```env
EXPO_PUBLIC_API_URL=http://192.168.0.103:5000
EXPO_PUBLIC_AUTH_URL=http://192.168.0.103:3000
```

Replace `192.168.0.103` with the PC's LAN IP (`ipconfig`) when using a physical
phone or Android emulator. `localhost` only works for Expo web or the iOS
simulator on the same machine. Start the web frontend with `npm run dev` and the
backend with `npm run dev`, then restart Expo with `npx expo start -c` so the new
env is bundled. Allow Node through Windows Firewall for ports 3000 and 5000 if
the phone cannot connect.

Production:

```env
EXPO_PUBLIC_API_URL=https://api.innerxbd.com
EXPO_PUBLIC_AUTH_URL=https://erp.innerxbd.com
```

- `EXPO_PUBLIC_API_URL` is the Express API origin.
- `EXPO_PUBLIC_AUTH_URL` is the web frontend origin that serves Better Auth.

Never commit `.env.local`.

### Login troubleshooting

- `Invalid origin` or `403`: redeploy the web frontend so `erp/src/lib/auth.ts`
  has the `@better-auth/expo` plugin and `trustedOrigins: ["erpapp://"]`.
  Verify with `curl -i https://erp.innerxbd.com/api/auth/expo-authorization-proxy?authorizationURL=https://example.com`
  (404 means the updated auth server is not deployed yet).
- Network error / timeout on a phone: confirm the PC LAN IP is used instead of
  `localhost`, both dev servers are running, and Windows Firewall allows ports
  `3000` and `5000`.
- `Could not create a session token`: check that the auth URL is reachable and
  that the device clock is correct; the app stores the Better Auth cookie and
  reads `/api/auth/token` with the `erpapp://` Expo origin header.
- `Invalid email or password`: the account must exist in the ERP database and
  use the same credentials as the web login.

## Screens

| Screen | Purpose |
|---|---|
| `app/login.tsx` | Email/password sign-in with Better Auth Expo client; JWT stored in SecureStore |
| `app/store-select.tsx` | Store picker loaded from `GET /api/stores/woo-options`; only accessible stores appear |
| `app/(tabs)/index.tsx` | Dashboard with order overview, financial metrics, stock health, sales bars, SteadFast summary, recent orders, top products and reminders |
| `app/(tabs)/orders.tsx` | Order list with debounced search, status/range/sort chips, pagination, stats, selection mode, bulk status, bulk assign and bulk courier booking |
| `app/order/[id].tsx` | Order detail: items, customer, courier, notes, timeline, status update, full edit dialog, assign employee, add note and send to courier |
| `app/(tabs)/courier.tsx` | Parcel list, state filters, balance and state totals, quick actions |
| `app/courier-book.tsx` | Single parcel booking and bulk booking of unbooked WooCommerce orders |
| `app/courier-track.tsx` | Track by consignment ID, invoice or tracking code with timeline |
| `app/courier-returns.tsx` | Create return request and view the return queue |
| `app/courier-resend.tsx` | Load an order, review fields, resend parcel; handles `ACTIVE_PARCEL` confirmation |
| `app/(tabs)/scan.tsx` | Camera barcode scan (QR + Code128 and more) or manual entry, `POST /api/scans`, scan history |
| `app/(tabs)/attendance.tsx` | Check-in/check-out, today's attendance, team attendance for admin and task list with completion toggle |
| `app/notifications.tsx` | Notification list, unread count, mark read, mark all read, click-to-navigate with store auto-select |
| `app/backup.tsx` | Admin-only backup list, run backup, encrypted download/share, restore snapshot or file upload, delete |
| `app/profile.tsx` | Account details, store switching, granted permissions, admin backup link and sign out |

Tabs shown depend on permissions: Orders requires `orders.view`, Courier
requires any courier permission, Scan requires `courier.scan`. Attendance and
Dashboard are available to `admin` and `employee`.

## Auth and permissions

- Sign-in uses `authClient.signIn.email` from `@better-auth/expo/client` with
  `SecureStore` storage.
- The JWT is read from `GET /api/auth/token` using the stored Better Auth cookie
  and persisted in SecureStore (`erp_jwt_token`).
- Every Express request sends `Authorization: Bearer <jwt>` and, when a store is
  selected, `x-woo-store: <storeId>`.
- Admins receive all permissions. For employees the app discovers access from
  the backend using non-mutating capability requests: list endpoints for view
  permissions, safe invalid-payload probes for mutation permissions, and
  `GET /api/backups` for the admin-only backup permission. A `403` hides the
  action; the backend remains the final authority.
- Store options come from `GET /api/stores/woo-options`, which the backend
  already filters by `UserStore` access. The selected store is persisted in
  SecureStore and sent on each request. Employees with no assigned store see a
  "No store access" screen.
- Roles `user` and suspended accounts are rejected at sign-in and during session
  restore.

> Limitation: the existing backend has no self-profile endpoint that returns
> the caller's permission map (only admin `GET /api/permissions/users`). The
> app therefore probes endpoint authorization instead of adding a backend
> route, and the backend still enforces every permission.

## API reuse

No backend module, route, table, or logic was changed. The app uses existing
endpoints such as:

- `GET /api/stores/woo-options`
- `GET /api/dashboard`
- `GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id`,
  `POST /api/orders/bulk`, `POST /api/orders/bulk-assign`
- `GET /api/orders/:id/assignments`, `POST /api/orders/:id/assignments`
- `POST /api/orders/:id/notes`, `GET /api/orders/:id/timeline`,
  `GET /api/orders/:id/activity`, `GET /api/users/assignable`
- `GET /api/courier`, `GET /api/courier/unbooked`, `POST /api/courier/book`,
  `POST /api/courier/book-orders`, `GET /api/courier/track`,
  `POST /api/courier/resend`, `GET/POST /api/courier/returns`
- `POST /api/scans`, `GET /api/scans/history`
- `GET /api/users/attendance`, `POST /api/users/attendance/check-in`,
  `POST /api/users/attendance/check-out`, `GET /api/users/tasks`,
  `PATCH /api/users/tasks/:id/status`
- `GET /api/notifications`, `GET /api/notifications/count`,
  `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`
- `GET /api/backups`, `POST /api/backups`, `GET /api/backups/:id/download`,
  `POST /api/backups/:id/restore`, `POST /api/backups/restore-file`,
  `DELETE /api/backups/:id`

## Notifications

- No phone push is used; the backend has no push integration.
- When the app is active, the bell polls `/api/notifications/count` every 5
  seconds and the notifications screen refreshes the first page every 5
  seconds. Polling pauses when the app is in the background.
- Tapping a notification marks it read, switches to its store when needed, and
  routes based on `link`:
  - `/orders/:id` → order detail
  - `/orders` → Orders tab
  - `/courier` → Courier tab
  - other links → closest available screen

## Backups

- Only `admin` users with `backup.manage` see the Backup screen and link.
- Download asks for the account password, re-verifies it through Better Auth,
  downloads the encrypted payload, writes it to app cache, and opens the system
  share sheet (`expo-sharing`).
- Restore supports both an existing snapshot and an uploaded backup file
  (`expo-document-picker`); both require confirmation because they replace the
  current ERP tables.
- The backup endpoints still enforce the admin role on the server.

## Design

The app follows the web ERP soft UI and HeroUI v3 visual language: translucent
white soft panels, slate text, indigo/violet accent tiles, pill status badges,
compact uppercase micro labels, rounded inputs and soft indigo shadows.

> HeroUI v3 (`@heroui/react`) is a DOM-only web package and cannot be mounted
> inside React Native. The app mirrors the web HeroUI v3 tokens, component
> patterns and interaction flow instead of using the web package directly.

- Background: soft gradient `#f7f8fd → #f5f6fa → #f4f7fb`; auth page uses the
  web-like `#fafaff → #f4f5fb → #f7f7fc` gradient with faint indigo/sky/pink
  orbs, gradient accent bar, gradient lock tile and inset form panel.
- Surfaces: translucent white gradient panels, `rgba(226,232,240,0.72)`
  hairline borders and soft indigo shadows.
- Text: `#0f172a` primary, `#475569` secondary, `#94a3b8` muted; micro labels
  use uppercase 10px bold tracking like the web section headers.
- Accent: indigo `#4f46e5`, violet `#7c3aed`, sky `#0ea5e9`; semantic tones
  are muted success, warning, danger, info, courier and violet.
- Spacing uses a 4px scale; cards use 16px radius (auth panel 32px), inputs
  12px, buttons 8px; primary buttons use the web soft indigo shadow.
- Lucide line icons at 16–20px with 1.5 stroke; no emoji, no looping motion.
- Layout uses flex wrap and a centered max-width content frame for tablets and
  web. Interactions mirror the web flow: login → store select → dashboard →
  module tabs/screens → detail/edit actions → notifications → profile/backup.

## Project structure

```text
erp-app/
  app/
    _layout.tsx          root providers and auth/store gate
    login.tsx
    store-select.tsx
    (tabs)/
      _layout.tsx        permission-aware bottom tabs
      index.tsx          dashboard
      orders.tsx
      courier.tsx
      scan.tsx
      attendance.tsx
    order/[id].tsx
    courier-book.tsx
    courier-track.tsx
    courier-returns.tsx
    courier-resend.tsx
    notifications.tsx
    backup.tsx
    profile.tsx
  components/
    ui.tsx               Screen, Card, Button, Field, Badge, Dialog, states
    AppHeader.tsx
    NotificationsBell.tsx
    StatTile.tsx
  constants/theme.ts     colors, spacing, radii, type and status tones
  lib/
    api.ts               Bearer + store fetch client and error envelope parsing
    auth.ts              Better Auth Expo client and SecureStore JWT helpers
    store.ts             active store persistence
    permissions.ts       permission keys and capability discovery
    app-context.tsx      auth and store providers
    config.ts            API/auth URLs
    format.ts            money, date and number formatting
    navigation.ts        notification link resolver
    types.ts             shared response types
```

## Verification

```bash
cd erp-app
npm run typecheck
npx expo config --type public
```

Manual checks on a device/emulator:

- Sign in with admin and employee accounts; role `user` is rejected.
- Employee with partial permissions sees only allowed tabs/actions.
- Changing store updates data and sends `x-woo-store`.
- Order list/search/filter, detail, assign, note and timeline work.
- Courier list, booking, tracking, returns and resend work.
- Camera scan restocks and appears in scan history.
- Attendance check-in/out and task toggle work.
- Notification count/list refresh, mark read and click navigation work.
- Backup is hidden for employees; admin can run/download/restore/delete.
- Web ERP remains unaffected.
