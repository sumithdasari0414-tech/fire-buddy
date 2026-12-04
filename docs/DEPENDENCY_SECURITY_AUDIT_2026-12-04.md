# Dependency security audit — 2026-12-04

**Status: release blocker identified; no dependency upgrades have been committed from this audit.**

## Evidence

- Audit workflow: `Dependency security audit`, run `47344791947`, on PR code head `5f61485e55cc543728f4b0035db4ab9762ffea76`.
- The production dependency audit failed at the high-severity threshold.
- The full dependency graph audit on the same lockfile lineage (run `47344332699`) reported **53 advisories: 5 critical and 48 high**.
- A non-mutating Bun remediation plan reported 57 advisory instances potentially fixable within existing dependency ranges, with 37 remaining after that plan.
- The plan identifies compatibility blockers including Firebase's gRPC dependency range, React Router v6, Vite 5, Vitest 3, Zod 3, and several transitive dependency constraints.
- The workflow also ran the in-range fixer only inside its disposable CI workspace and uploaded the resulting lockfile as review evidence. No generated lockfile or package manifest was committed to the repository.

## Why this remains a blocker

The audit is evidence of vulnerable dependency versions in the resolved graph. It does not by itself prove exploitability in FireBuddy's deployed configuration, but critical/high advisories cannot be ignored in a government-facing project.

Some fixes are straightforward patch-level updates within existing ranges. Others require major-version or upstream dependency changes. Forcing those upgrades without compatibility review could break the application or its test/build toolchain.

## Required remediation sequence

1. Review the generated in-range lockfile changes and confirm exactly which package versions changed.
2. Apply patch/minor updates in a dedicated reviewed change set.
3. Run the full application test matrix, browser E2E, Firestore emulator, Supabase migration checks, and Deno Edge Function typechecks on the resulting exact commit.
4. Address remaining direct-dependency and upstream range blockers through deliberate compatibility upgrades, not blind overrides.
5. Re-run both production and full dependency audits; attach the report to the release record.
6. Do not approve a production or emergency-response release while critical/high findings remain unexplained and unaccepted by the designated security owner.

## Safety boundary

No production deployment, credential change, emergency workflow activation, or live dispatch integration was performed as part of this audit.
