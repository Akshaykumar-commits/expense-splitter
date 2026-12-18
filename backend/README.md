# Expense Splitter Backend

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` for PostgreSQL.
3. Run `npm run prisma:migrate` to create the database schema.
4. Run `npm test` to execute the unit tests.
5. Run `npm run dev` to start the API. Public health check: `/api/health`.

The MVP sign-in flow can look up a user by email with `GET /api/users/lookup?email=...`. This read-only endpoint returns only the user's `id`, `name`, and `email` and will be replaced by real authentication.
