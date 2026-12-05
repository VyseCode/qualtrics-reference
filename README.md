# Qualtrics XM Reference

A local-only, fictional experience-management workspace built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Mongoose, and Zod.

## Run locally

Requirements: Node.js 20.9+, npm, and MongoDB running on 127.0.0.1:27017.

```bash
npm install
npm run seed
npm run dev
```

Open [http://127.0.0.1:4056](http://127.0.0.1:4056). Both development and production scripts bind to loopback only. The default MongoDB database is `qualtrics_ref`; copy `.env.example` to `.env.local` only if you need to override `MONGODB_URI`.

Seed data is source-controlled TypeScript. `npm run seed` uses idempotent upserts and never drops collections or removes user-created data. Running it again refreshes the same demo records without duplicating them.

## Workspace features

- Survey library and project status management.
- Builder for choice, rating, text, and NPS questions, with required flags, editable choices, reordering, and a local preview.
- Explicit local simulation that creates fictional responses in MongoDB; it never sends invitations or contacts respondents.
- Response explorer filters for survey, synthetic segment, channel, date range, sentiment, score, and text search, with CSV export.
- Audience segments, response/satisfaction/NPS dashboards, trends, sentiment themes, workspace settings, and audit activity.
- Synthetic data only. No respondent names, email addresses, phone numbers, or external survey integrations.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

For an end-to-end browser and API pass, start the production server with `npm run start` in one terminal and run `npm run smoke` in another. The smoke script uses the local Chrome binary and creates fictional simulation responses.

The health endpoint is `GET /api/health`. API handlers are explicit under `src/app/api/`; data access and validation logic lives in `src/lib/`.
