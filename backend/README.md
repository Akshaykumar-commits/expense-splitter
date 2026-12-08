# Expense Splitter Backend

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` for PostgreSQL.
3. Run `npm run prisma:migrate` to create the database schema.
4. Run `npm test` to execute the unit tests.
5. Run `npm run dev` to start the API. The health endpoint is `/health`.
