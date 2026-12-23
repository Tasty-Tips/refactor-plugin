# @mini/server

The order service: `src/routes.mjs` holds the routes, `src/jobs/` the jobs that run outside a
request, `migrations/` the database schema. PostgreSQL and Redis must be running.

Settings, all from the environment: `DATABASE_URL`, `REDIS_HOST` (127.0.0.1 when not set),
`MAIL_URL` (the mail provider's endpoint) and `PORT` (3000 when not set).

The gateway in front of the service lets a request with the same `Idempotency-Key` through
once, so a client that repeats `POST /orders` creates one order.

## Start

1. Apply the migrations: `npm run migrate`.
2. Start the service: `npm start`.

Why things are the way they are: [DECISIONS.md](DECISIONS.md).
