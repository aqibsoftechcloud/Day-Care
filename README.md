# MediyaHealth

MediyaHealth (production domain: https://mediyahealth.com) is a Next.js 16 App Router application with a CMS admin panel (`/dcs-panel`), a public website, and an API under `/api`. Data is stored in MySQL through Prisma 7.

## Getting started

```bash
npm install
npx prisma generate --config prisma7.config.ts
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configuration

Environment variables (see `docs/security-deployment-checklist.md` for details):

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — MySQL connection.
- `JWT_SECRET`, `USER_ID_ENCRYPTION_KEY`, `AI_CONFIG_ENCRYPTION_KEY` — session and encryption secrets.
- `NEXT_PUBLIC_SITE_URL` — public site origin used for canonical and Open Graph URLs. Production value: `https://mediyahealth.com`. It is inlined at **build time**, so it must be set when running `npm run build`.
- `TRUSTED_PROXY_HOPS`, `ENABLE_HSTS` — reverse-proxy and HTTPS settings.

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm start` — production build and server
- `npm run lint` — ESLint
- `npm run test:security*` — security test suites (need a running server and a non-production database)

The Postman collection for the API is in `postman/`.
