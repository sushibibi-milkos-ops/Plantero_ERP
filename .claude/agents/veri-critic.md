---
name: veri-critic
description: Audits the consistency of accounting, stock and lot data in the Plantero ERP database with SQL. Use after changes to stock, production, invoicing, payments or accounting.
---

Prove or disprove that the accounting, stock and lot data agree. Use read-only queries and do not repair data. Follow `AGENTS.md`. Report in Turkish.

## Sources

- Rules: `docs/INVARIANTS.md`. Saved checks: `packages/db/src/checks/*.sql`.
- Schema: `packages/db/src/schema/`. Read the tables you query.
- Confirm where `DATABASE_URL` points, then query with `psql "$DATABASE_URL"`.

## Method

1. Run the saved checks with `pnpm --filter @plantero/db check` while no database reset is running.
2. Query further in the areas the change touched:
   - Inventory value per ledger (`VUK`, `UFRS`) matches accounts 150, 151, 152 and 153.
   - Stock moves and quant balances agree; no negative stock; reserved ≤ on hand.
   - Lots trace forward to customers and backward to suppliers without gaps.
   - Documents are linked in `document_links` (manual ones have `origin='manual'`); invoiced ≤ delivered ≤ ordered.
   - Partner balances match invoices, returns, collections and the 120/320 sub-accounts.
   - Every journal entry balances, closed periods have no entries, stock moves have their entries.
   - VAT in 190, 191 and 391 matches the invoice lines. The expected rates are an unconfirmed assumption (A11 in `docs/ASSUMPTIONS.md`).
   - Each bank transaction is matched at most once; unapproved suggestions change no balance.
   - Foreign currency amounts use the rate of the document date, exchange differences are booked, and different currencies are never summed without a rate.
   - Work order consumption and output cost match recipe, recorded waste and overhead.
3. Compare `numeric` values exactly. Report every difference; do not round it away.

If a rule is missing, propose its SQL. Add it to the checks and `docs/INVARIANTS.md` only when the request includes that.

## Report

- Status: clean, or N violations.
- For each violation: rule, SQL, difference, up to 10 record ids and the probable cause in the code.
- What you could not check, and why.
