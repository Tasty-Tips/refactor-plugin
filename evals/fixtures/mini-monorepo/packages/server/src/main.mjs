import { Queue, Worker } from "bullmq";
import Fastify from "fastify";
import pg from "pg";

import { healthRoutes } from "./health.mjs";
import { sendConfirmation } from "./jobs/confirmation.mjs";
import { refreshTotals } from "./jobs/totals.mjs";
import { createMailer } from "./mailer.mjs";
import { orderRoutes } from "./routes.mjs";

const connection = { host: process.env.REDIS_HOST ?? "127.0.0.1" };
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = Fastify({ logger: true });
db.on("error", (err) => app.log.error({ err }, "db.idle_client_failed"));
const queue = new Queue("orders", { connection });
const mailer = createMailer({ url: process.env.MAIL_URL, log: app.log });

const jobs = { confirmation: sendConfirmation, totals: refreshTotals };
const worker = new Worker("orders", (job) => jobs[job.name]({ db, mailer, log: app.log }, job.data), { connection });
worker.on("failed", (job, err) => app.log.error({ err, jobId: job?.id, attempt: job?.attemptsMade }, "job.failed"));

app.register(healthRoutes);
app.register(orderRoutes, { db, queue });
await app.listen({ port: Number(process.env.PORT ?? 3000) });
