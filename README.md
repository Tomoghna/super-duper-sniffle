# Fitness Zone

fight for fitness

Fitness Zone is an Expo/React Native gym app with separate admin and member experiences, backed by a Docker Compose deployment with a REST gateway, identity, member, attendance, billing, and member-portal services, and PostgreSQL. The backend is intended to run on the gym's server.

## Start the backend

Requires Docker Engine with Docker Compose.

1. Copy `backend/.env.example` to `backend/.env`.
2. Replace the example values. Use unique random values for `POSTGRES_PASSWORD`, `JWT_SECRET`, and `SERVICE_TOKEN`. Generate `PHOTO_ENCRYPTION_KEY` with `openssl rand -base64 32`. Set a bootstrap admin email and a password of at least 12 characters.
3. Start the services:

   ```sh
   docker compose --env-file backend/.env up --build -d
   ```

The API gateway is available on port `4000`. Only the gateway port is published to the host; PostgreSQL and the internal services remain on the private Docker network. The first database start creates the schemas and three sample plans. The bootstrap admin is created once and is not reset when the containers restart.

The PostgreSQL data and encrypted member photos are persisted in Docker volumes. Back up both volumes and keep a secure backup of `PHOTO_ENCRYPTION_KEY`; without that key, stored photos cannot be decrypted.

## Configure email

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `backend/.env` using credentials from your email provider. Port `587` with `SMTP_SECURE=false` uses STARTTLS; port `465` normally uses `SMTP_SECURE=true`. Keep the SMTP password private, then restart the backend with `docker compose --env-file backend/.env up --build -d`.

The sign-in screen's **Forgot password?** flow sends a six-digit email code that expires in 10 minutes. Codes are one-use, limited to five attempts, and requests are rate limited. Email alerts are sent for membership-expiry reminders, check-ins/check-outs, payment notifications, and gym announcements. Password-reset requests use a generic response whether or not an account exists. Password reset is unavailable until SMTP is configured.

## Connect Expo Go

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to an address that the phone can reach, for example `http://192.168.1.25:4000` on a reachable LAN or an HTTPS Cloudflare Tunnel URL.
3. Install and start the mobile app:

   ```sh
   npm install
   npm start
   ```

For WSL, `npx expo start --tunnel` can make the Expo app bundle reachable, but it does not tunnel the backend. If the Expo CLI cannot create its managed tunnel, use its ngrok tunnel option (`npx expo start --tunnel ngrok`) or connect over a reachable LAN. In either case, configure `EXPO_PUBLIC_API_URL` with a separate address the phone can reach. When using Cloudflare Tunnel, route only to the API gateway on port `4000`; do not expose the database or internal service ports.

## Run the web app

The same app runs in desktop browsers and mobile browsers such as iOS Safari.

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the backend address reachable from the browser.
2. Set `CORS_ORIGINS` in `backend/.env` to the exact web origin(s), such as `http://localhost:8081` for local development and `https://gym.example.com` for deployment, then restart the backend.
3. Run locally with `npm run web`, or create a static web build with `npm run build:web`. Deploy the generated `dist/` directory to a static web host over HTTPS. Set `EXPO_PUBLIC_API_URL` to the deployed HTTPS API before building.

Web camera access for QR scanning requires HTTPS (except localhost). Phone step counts and remote push notifications remain available only in the native app; wellness logging and in-app notifications work in the browser.

## Backend capabilities

- Admin sign-in with a bootstrap administrator, hashed password, and 12-hour JWT.
- Member creation, listing, suspension, restoration, and plan assignment.
- Admins can assign Admin, Trainer, or Member roles to accounts. Trainers can use the admin app except role assignment and member deletion.
- The Members screen can archive member accounts, disabling sign-in while retaining payment and attendance history.
- Passport/Aadhaar photo upload with image type and size validation. Photos are encrypted at rest and served only through authenticated API requests.
- Membership plan create, edit, list, and removal. Plan edits apply to future enrollments; existing memberships retain their plan and expiry. Pending cash payments keep the price and duration captured when recorded.
- Attendance check-in and check-out with duplicate same-day check-in prevention.
- Admins and trainers can scan a member's digital-card QR to view membership details and check them in or out.
- Cash payments remain pending until an administrator verifies them. Verification updates membership expiry exactly once, including if a request is retried.
- Razorpay online membership payments, verified server-side before extending a membership.
- Admin alerts for member check-ins/check-outs, cash payments, and completed online payments, with unread counts and read state.
- Push notifications for membership expiry reminders, check-ins/check-outs, payment updates, announcements, and staff activity alerts.
- Member sign-in with a profile, membership QR card, payments, visit history, payment and check-in/out notifications, read-only announcements, and a group chat with a server-enforced 10-minute posting limit.
- Member wellness tools for phone pedometer step counts, general diet guidance, and daily food calorie logging.

The Expo app keeps the access token in memory and requires a new sign-in after it restarts. Administrators can create member accounts and post announcements. Members sign in with their provisioned email and password. Member, plan, attendance, and payment data is loaded from PostgreSQL; it is no longer seeded into the app's local state.

## Push notifications

Push permission is requested after sign-in. Device tokens are tied to the signed-in member or staff account and removed when the user signs out. Android remote notifications require an EAS project and an Android development or installable build; Expo Go does not support remote push notifications on Android.

1. Run `npx eas-cli@latest login` and `npx eas-cli@latest build:configure` to link the app to an EAS project. This adds the project ID to the Expo app config. Alternatively, set `EXPO_PUBLIC_EAS_PROJECT_ID` in the root `.env` and in the EAS build environment.
2. In the EAS project credentials, configure Android FCM V1 using a Firebase service account. Keep the service-account JSON out of the repository.
3. Build and install an Android development or preview APK. Sign in and allow notifications. The app registers the device with the backend; announcements and member/staff payment and attendance events are sent through Expo Push.

## API outline

All routes except login and health checks require `Authorization: Bearer <token>`.

- `POST /api/auth/login`
- `POST /api/auth/password-reset/request`; `POST /api/auth/password-reset/complete`
- `GET|POST /api/members`; `PATCH /api/members/:id/suspend`; `PATCH /api/members/:id/restore`
- `PATCH /api/members/:id/role`; `DELETE /api/members/:id` (archives the account and retains history)
- `GET|POST /api/plans`; `PATCH|DELETE /api/plans/:name`
- `GET /api/attendance`; `POST /api/attendance/check-in`; `PATCH /api/attendance/:visitId/check-out`
- `GET /api/payments`; `POST /api/payments/cash`; `POST /api/payments/:id/verify`
- `GET|POST /api/admin/announcements`
- `GET /api/admin/notifications`; `PATCH /api/admin/notifications/:id/read`
- `POST|DELETE /api/admin/push-token`; authenticated member push-token registration is under `/api/member/push-token`.
- Authenticated member endpoints under `/api/member/` for profile, attendance, plans, payments, card QR, announcements, chat, notifications, steps, and food logs.
- `POST /api/member/payments/orders` starts an online membership payment. Configure Razorpay credentials and set `PUBLIC_API_URL` to the publicly reachable HTTPS gateway URL in `backend/.env`.

Health checks are available at `/health`.

## Current scope and security notes

The gateway, identity, members, attendance, billing, and member-portal services are separate containers, using service-owned PostgreSQL schemas in one database for this initial gym-hosted deployment. Set `CORS_ORIGINS` to the exact origin(s) of the browser app. Native Expo requests do not require browser CORS.

Razorpay checkout requires the gym's own Razorpay credentials and public HTTPS gateway URL. The phone step counter uses the operating system pedometer interface exposed through Expo Sensors; availability and permissions vary by device. No Aadhaar number is collected or stored. Cloudflare Tunnel provisioning and ESP32/fingerprint device ingestion are not included.

For local development, set `CORS_ORIGINS` to the exact browser origin(s), start the backend, then run Expo. Never commit `backend/.env` or the root `.env`; both are ignored by Git.
