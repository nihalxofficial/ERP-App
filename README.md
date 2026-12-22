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
| `app/forgot-password.tsx`, `app/reset-password.tsx`, `app/register.tsx` | Native password reset and self-registration flows matching the web auth pages |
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
| `app/backup.tsx` | Admin-only backup list, run backup, schedule frequency/time/retention, encrypted download/share, restore snapshot or file upload, delete |
| `app/profile.tsx` | Account details, edit information, store switching, granted permissions, admin backup link and sign out |
| `app/more.tsx` | Permission-aware module hub for the full ERP navigation |
| `app/customers.tsx`, `app/customer/[id].tsx` | Customer list/search/filter/sort, detail, fraud score, order history, internal notes and assignment |
| `app/products.tsx`, `app/product/[id].tsx`, `app/product-categories.tsx` | Read-only Woo catalog, ERP stock in/out, variations, attributes and category list |
| `app/courier-pending.tsx`, `app/courier-pickups.tsx`, `app/courier-reminders.tsx` | Pending parcels, pickup request form with police-station lookup and exchange/reschedule reminders |
| `app/accounts.tsx`, `app/accounts-expenses.tsx`, `app/accounts-settlements.tsx` | Revenue/COGS/profit overview with charts, expense entries/categories, payouts and payment details |
| `app/reports.tsx` | Sales/delivery/operations/employee reports with colored charts and range filters |
| `app/employees.tsx`, `app/team-tasks.tsx` | Employee account management (admin) and order/customer assignment queues |
| `app/settings-general.tsx`, `app/settings-stores.tsx`, `app/settings-permissions.tsx`, `app/settings-activity.tsx`, `app/settings-password.tsx` | General branding, store integrations, per-user permissions/store access, activity audit log and password change |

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
- Status/fraud/stock/delivery progress bars and charts use semantic web
  palette colors: indigo `#6366f1`, violet `#7c3aed`, emerald `#10b981`,
  amber `#f59e0b`, rose `#f43f5e` and sky `#38bdf8`.
- Shared Dialogs scroll long content on small screens, Buttons wrap two-line
  labels with minimum touch height, and long rows use flex shrink/truncation to
  avoid text overflow.
- Global Toasts (`ToastHost` + `lib/toast.ts`) provide soft success/error/info
  feedback above the tab bar without breaking action layouts.
- Login screen uses the same web copy, icons, inset form panel, gradient accent
  bar, lock tile, show/hide password toggle and web links for forgot password
  and registration.
- Spacing uses a 4px scale; cards use 16px radius (auth panel 32px), inputs
  12px, buttons 8px; primary buttons use the web soft indigo shadow.
- Lucide line icons at 16–20px with 1.5 stroke; no emoji, no looping motion.
- App header includes the permission-aware **All modules** hub (`more.tsx`),
  notification bell and profile shortcut.
- Mobile covers the full web navigation: dashboard, orders, customers,
  products/categories, courier pending/add/tracking/manage/returns/pickups/
  reminders/scan, accounts overview/expenses/settlements, reports, employees
  and assignment tasks, settings (general/stores/permissions/activity/password),
  information/profile and backup. Actions that web restricts to permission or
  admin are hidden here too and remain enforced by the backend.
- Reports and Accounts charts use `GroupedBarChart` with the web semantic
  colors; Dashboard uses the same chart for sales plus a colored stock-health
  bar (`healthy/low/out`).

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

## Parity additions

- **CSV export:** shared `lib/export-csv.ts` with native file share + web download; export actions on Orders, Customers, Products, Expenses, Settlements, Reports, Activity, Attendance (day + custom range via `/api/users/attendance/export`) and Reminders.
- **Courier labels:** selection mode on the courier list generates printable 3in SteadFast-style labels (Code128 barcode, invoice, SF-ID, recipient, address, COD) via `expo-print`, with PDF-share fallback via `expo-sharing`.
- **Products:** list-level stock in/out and bulk stock (`add/subtract/set`) dialogs; product page shows gallery images, ERP cost, stock value, cost note/source; per-variation stock adjustment intentionally excluded because the web app does not have it.
- **Customers:** single and bulk assignment from the customer list plus direct link to team tasks.
- **Orders:** all-order-tasks shortcut and assignment access from the edit dialog (alongside existing detail assignment).
- **Stores:** activate, disconnect WooCommerce/SteadFast (optionally clearing credentials) and delete store actions.
- **Activity log:** role and date filters.
- **Team tasks:** duration range filter (`all/today/yesterday/7days/30days/6months/1year`).
- **Native auth:** forgot password, reset password and register screens in the same soft auth shell; login links are now internal routes.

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
