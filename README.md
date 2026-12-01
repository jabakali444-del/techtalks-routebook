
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
