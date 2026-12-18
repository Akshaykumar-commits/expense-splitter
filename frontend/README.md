# Expense Splitter Frontend

Install dependencies with `npm install`, then start the Vite server with `npm run dev`. The dev server proxies `/api` to `http://localhost:3000`; start the backend separately on port 3000.

MVP sign-in looks up an account by email through the backend's read-only `GET /api/users/lookup?email=...` endpoint. The frontend stores only the selected user id in local storage and sends it as `x-user-id` on API calls.

Run `npm test` for money helper tests and `npm run build` to type-check and build the app.
