# Repository Guidelines

## Editing Permissions

- Treat `(no edit)`, `no edit`, and equivalent read-only instructions as strict limits.
- Restrict work to research, analysis, discussion, planning, and feedback.
- Do not create, modify, delete, or rename files. Avoid commands that write files or change data, including builds, formatters, and database resets.
- Resume editing only when the user explicitly authorizes changes, and only within the authorized scope.

## Scope and Context

- Keep changes focused on the request.
- Start with the affected files and nearby implementations. Read the relevant sections of [CLAUDE.md](CLAUDE.md), [architecture](docs/ARCHITECTURE.md), [module specifications](docs/modules/) and [invariants](docs/INVARIANTS.md) before changing business logic. Expand only as dependencies require.
- Distinguish approved requirements from [assumptions](docs/ASSUMPTIONS.md), [open items](docs/FOLLOW-UPS.md) and dated reports in `docs/internal/`. Verify current behavior against code and tests. Flag conflicting requirements and update affected documentation when an approved contract changes.
- Evaluate proposed changes against usability, feasibility and maintenance costs. Explain material trade-offs briefly.

## Project Structure and Style

- `apps/web/src/app` contains Next.js routes. Keep feature actions, queries and components in `apps/web/src/modules`, shared UI in `apps/web/src/components` and static assets in `apps/web/public`.
- Put BullMQ jobs in `apps/worker/src/jobs` and schedules in `apps/worker/src/queues.ts`.
- Keep business logic in `packages/core`, Drizzle schemas and SQL checks in `packages/db`, and external clients in `packages/integrations` or `packages/ai`. Reuse existing services across web and worker.
- Follow ESLint and nearby strict TypeScript patterns. Use two spaces, single quotes, explicit type imports, PascalCase components, camelCase functions and kebab-case component files such as `work-order-tabs.tsx`.
- Preserve approved interactions, shared styles and Turkish UI terminology. Use requested wording. Follow local logging conventions, remove temporary debug output and keep comments focused on why.

## ERP Invariants

- Guard server actions with `requirePermission` and `withAudit`. Record stock and related accounting entries through `postStockMove` and `postJournalEntry` in one transaction. Preserve VUK and UFRS postings.
- Use `decimal.js` for money. Store timestamps in UTC and display them in `Europe/Istanbul`.
- Require lots for tracked products. Block quarantined or rejected lots from production and shipment. Preserve earliest-expiry-first selection and documented exceptions.
- Preserve imported product names and barcodes. Maintain `document_links` and enforce invoiced quantity ≤ delivered quantity ≤ ordered quantity.

## Development and Verification

Use Node.js 22+, pnpm 10.33.0, PostgreSQL 16 and Redis. Check root and package scripts before running commands. Read available logs directly. Leave existing user processes untouched unless asked.

- Run `pnpm install --frozen-lockfile` from the root. Configure `DATABASE_URL` and `REDIS_URL` using `.env.example`. After dependency changes, verify compatibility and report conflicts. Avoid unrelated upgrades.
- Confirm the database target before writing. On an empty local database, run `pnpm db:push` then `pnpm db:seed` for synthetic fixtures from `data/debug/`. **Both `pnpm db:reset` and `scripts/gate.sh` recreate database contents. Use only a disposable test database.**
- Run `pnpm dev` for web and worker or `pnpm dev:web` for web alone. Use `pnpm build` for production builds.
- Match checks to the change. For documentation, review the diff and references. For code, run relevant tests, `pnpm typecheck` and `pnpm lint`. Verify affected UI flows on desktop and mobile.
- Run `pnpm test` for Vitest. Add regression cases in `*.test.ts` alongside services or under `__tests__/`. Run `pnpm e2e` for Playwright scenarios in `apps/web/e2e/*.spec.ts`. The script expects Chromium under `/opt/pw-browsers`.
- After data changes, run `pnpm db:check`. Without `flock`, use `pnpm --filter @plantero/db check` when no reset is running.

## Production Safety

- Review applicable security, privacy and deployment instructions before production commands, including metadata reads. Obtain explicit, scope-specific approval before reading or modifying production user data.
- Never retrieve or expose secret values. Exclude identifiers, raw payloads and full production log entries from reports. Do not query production logs by user identifier.
- Keep demo accounts, synthetic data and debug controls isolated from production. Distinguish sandbox responses from confirmed live transactions.
- Publish or deploy only when explicitly requested. Verify target runtime, build steps, schema changes and release safeguards. Never bypass release guards.

## Git and Handoff

- Check Git status, diffs and ignore rules before staging. Stage or commit only when requested. Exclude unrelated and ignored files. Push only with explicit authorization.
- For requested commits, use a concise English subject such as `e2e: verify invoice totals` and a separate body explaining the change. Use two `-m` arguments.
- In pull requests, describe the affected workflow, link related issues and include UI screenshots or schema rollout notes where relevant.
- Summarize changes and verification concisely. Separate failures, skips and checks that did not run. State remaining risks and unverified behavior.
