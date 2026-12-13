
# RouteBook

RouteBook is a proposed distributor sales and stock management MVP for small distributors and van sales representatives.

## MVP Workflow

Load van stock → Record a customer sale → Record full or partial payment → Reconcile stock, cash, and customer balances at day end.

## Project Documentation

- [Discovery & Validation](docs/discovery-validation.md)
- [Product Requirements Document](docs/PRD.md)
- [Technical Design Document](docs/RouteBook_TDD.md)

## Local database setup

RouteBook uses PostgreSQL with Prisma. Install PostgreSQL locally, create an empty database named `routebook`, then copy `.env.example` to `.env` and set `DATABASE_URL` to your local connection string. `.env` is ignored by Git; do not commit database credentials.

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

`db:migrate` applies the checked-in migrations to your development database. `db:seed` adds the fictional `TEST-01` product and creates its van-stock row at zero only when missing. It is safe to run again: existing product details and stock quantity are preserved.

For later migrations, edit `prisma/schema.prisma` and run `npx prisma migrate dev --name describe_change`. Use `npm run db:deploy` to apply committed migrations in a deployment environment; configure `DATABASE_URL` there as a secret.

## Automated stock, sale, payment, and reconciliation tests

The integration tests use a separate PostgreSQL database named `routebook_test`. They create fictional customers and products; they do not use or modify the development database named `routebook`.

Create `routebook_test` once in PostgreSQL, then copy your local environment file and change only the database name in the URL:

```powershell
Copy-Item .env .env.test
notepad .env.test
```

Keep `.env.test` local. It is ignored by Git. In its `DATABASE_URL`, replace `/routebook?` with `/routebook_test?` and save it. The test configuration refuses to run if the URL points to any other database.

Apply the migrations and run the checks:

```bash
npm run db:test:deploy
npm test
npm run lint:tests
```

The tests verify loading 100 units, selling 20 for $40, and recording a $25 payment leaves 80 units and $15 due. Sale-correction tests then verify that correcting the sale to 15 units leaves 85 in stock, preserves the $25 already collected, and leaves $5 due. They also check the audit record, exact retries, stale sale versions, invalid reasons or quantities, stock limits, payment limits, concurrent corrections, and rollback if the audit write fails. The Overview page reads daily loads, sales, payments, current stock, and correction history from PostgreSQL.

`npm run test:watch` runs Vitest in watch mode. GitHub Actions runs the tests, test-file lint, migrations against a disposable PostgreSQL service, and the production build on pull requests.

## Local representative sign-in

Copy the representative sign-in values from `.env.example` into your local `.env` and replace the example email and password. Generate a session secret locally with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Put the generated value in `ROUTEBOOK_SESSION_SECRET`. These values are local secrets; do not share or commit `.env`. The app uses a signed, HTTP-only, same-site session cookie for the single representative workflow. Change the local password and session secret before any hosted demo.

The seed creates one fictional `Demo Shop` customer and the `TEST-01` product. It is repeatable and preserves any existing customer, product, or stock values.

## Project Status

The team lead confirmed that the team reviewed the PRD and TDD and that TechTalks explicitly authorized Sprint 3 development on 2026-12-01. User interviews have not been conducted, so local user needs and demand remain unvalidated.

## Getting Started

First, install the dependencies:

```bash
npm install
```

Then, run the development server:

```bash
npm run dev
```

Open http://localhost:3000 in your browser to see the result.

You can start editing the page by modifying `src/app/page.js`. The page auto-updates as you edit your files.

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Learn Next.js](https://nextjs.org/learn)

## Deployment

The project can be deployed using the [Vercel Platform](https://vercel.com/). Connect the Prisma Postgres integration to the Vercel project for the Production environment. The integration should provide `STORAGE_DATABASE_URL` (direct connection) and `STORAGE_DATABASE_URL_POOLED` (runtime connection). Production builds apply committed Prisma migrations using the direct URL, seed the fictional demo records idempotently, generate Prisma Client, and then build Next.js. The app uses the pooled URL at runtime when `DATABASE_URL` is not set.
