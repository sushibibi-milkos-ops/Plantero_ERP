# CLAUDE.md

Follow the shared repository instructions in AGENTS.md below.

@AGENTS.md

Read referenced documents only as required by the current task; do not preload every linked file.

## File changes

- Always make file modifications with the dedicated file tools: `Edit` for existing files, `Write` for new files. Prefer `Edit` over `Write` when modifying an existing file.
- Never use Bash to edit files, including `sed -i`, `awk`, `perl -i`, shell redirects, heredocs, or Python/Node scripts that rewrite files.
- Use Bash for running commands, tests, builds, Git operations, and searches. Prefer `Read`, `Grep`, and `Glob` for file inspection.
- For changes across multiple files, use repeated `Edit` calls, with `replace_all` for repeated strings within a file.
- Exception: use Bash only when the dedicated tools cannot perform the operation (e.g. moving or renaming files, running a project generator script). For a bulk transformation that would take many edits, explain why and ask before proceeding.

## Project map

Plantero ERP keeps stock, production and finance in one database. Development data comes from synthetic files in `data/debug/`.

- `apps/web` (Next.js 15, React 19, Tailwind v4, shadcn/ui) and `apps/worker` (BullMQ jobs).
- `packages/core` (domain services) and `packages/db` (Drizzle schema, seeds, SQL checks, Excel import).
- `packages/integrations` and `packages/ai`. Without real credentials, integrations return sandbox data and AI falls back to rule-based logic.

## UI

- Follow the skills in `.claude/skills/{design-engineering,apple-design,animate,pick-ui-library}/`.
- Support 375px mobile widths. Reuse the shared components in `apps/web/src/components` (`PageHeader`, `DataTable`, `KpiCard`, `StatusBadge`, `EmptyState`, `MoneyCell`, `LotBadge`, `ExpiryBadge`).
- Follow the visual direction in `docs/ARCHITECTURE.md` (section 10). Sales orders, the order detail and the cash flow page are the reference screens. Other screens are restyled in a separate plan; do not restyle them unless asked.

Test accounts: `docs/TEST-ACCOUNTS.md`.
