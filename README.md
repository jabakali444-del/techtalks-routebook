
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

## Automated sale tests

The sale integration tests use a separate PostgreSQL database named `routebook_test`. They create a fictional customer and product and reset the test product to 100 units; they do not use or modify the development database named `routebook`.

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

The tests verify the $40 sale (20 units at $2 each) leaves 80 of 100 units, exact retries do not duplicate sales or payments, reuse of a request ID with different data is rejected, insufficient stock is rejected, concurrent sales cannot oversell, and concurrent payments cannot collect more than the sale total. Customer accounts show saved sales, payments, and balances; a $25 payment against $40 leaves $15 due, and recording the remaining $15 leaves $0 due.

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

The project can be deployed using the [Vercel Platform](https://vercel.com/).
