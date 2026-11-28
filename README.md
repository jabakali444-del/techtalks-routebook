# RouteBook

RouteBook is a proposed distributor sales and stock management MVP for small distributors and van sales representatives.

## MVP workflow

Load van stock → Record a customer sale → Record full or partial payment → Reconcile stock, cash, and customer balances at day end.

## Project documentation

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

## Project status

The project proposal was approved by TechTalks. The PRD is a draft for team review. User interviews have not been conducted, so local user needs and demand remain unvalidated.

Full development must wait for the required documentation review and explicit authorization.
