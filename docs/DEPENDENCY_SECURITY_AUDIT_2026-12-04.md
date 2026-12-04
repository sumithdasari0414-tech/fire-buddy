# Dependency security audit — 2026-12-04

**Status: HIGH/CRITICAL GATE PASSED ON THE REMEDIATION CANDIDATE. Six lower-severity advisory instances remain in the full dependency graph. This is not a zero-finding audit.**

## Baseline

- Earlier full dependency audit: 53 high/critical findings (5 critical, 48 high) on the previously committed lockfile.
- Earlier production dependency audit failed the high-severity threshold.
- Bun's advisory report is version- and dependency-graph-specific; counts are not directly comparable between all report formats.

## Remediation

The dependency candidate was generated using Bun 1.4.5 in GitHub Actions and then committed as:

- Dependency commit: `38721e0b6f09b65474eb178f7506e620e40d12a4`
- Package manifest: `package.json`
- Lockfile: `bun.lock`
- Candidate validation workflow: `Dependency security audit`, run `47347138743`.

The remediation included:
- Vite 5 → 6.4.6
- Vitest 3 → 4.1.12
- Zod 3 → 4.6.7
- React Router DOM 6 → 7.18.7
- Updated vulnerable transitive dependencies including `@grpc/grpc-js`, `@remix-run/router`, `glob`, `minimatch`, `websocket-driver`, `ws`, `postcss`, `source-map-js`, `nanoid`, `re2js`, `cross-spawn`, `brace-expansion`, `lodash` and `picomatch`.
- Added scoped Bun overrides for third-party dependency ranges that otherwise prevented safe versions from resolving.

Major-version updates were not accepted solely on audit output. The candidate was tested before its manifest and lockfile were committed.

## Candidate verification evidence

Workflow run `47347138743` completed successfully for the remediation candidate:

| Check | Result |
|---|---|
| TypeScript typecheck | Pass |
| Unit tests | 48 passed across 9 files |
| ESLint | Pass; existing warnings remain |
| Vite production build | Pass |
| Production audit at high severity | Pass |
| Full dependency graph audit at high severity | Pass |

Audit output:
- Production: no high/critical advisories found; 3 findings remain below the high threshold.
- Full graph: no high/critical advisories found; 6 findings remain below the high threshold.

The candidate build also passed the existing compressed bundle budget. This is a build-time budget check, not real-device performance acceptance.

## Exact-commit verification still required

The candidate passed its checks before the dependency files were committed. The commit is now in the PR branch, and the standard audit workflow has been changed back to a strict, non-mutating lockfile gate. It runs `bun install --frozen-lockfile`, production audit and full-graph audit against the committed lockfile.

The complete CI, browser, Firestore emulator, Supabase migration and Deno workflow matrix must pass on the resulting exact branch head before PR #9 can be considered for review. The dependency candidate job itself does not replace that exact-commit matrix.

## Remaining work

1. Inspect and disposition the six lower-severity advisory instances using the uploaded JSON audit inventory.
2. Keep the audit workflow non-mutating: upgrades belong in a reviewed change set, not in an ordinary CI run.
3. Re-run the complete test matrix after any further dependency change.
4. Review the major-version migrations for routing, Zod schemas, Vite and Vitest before any release approval.
5. Obtain independent security review and confirm the hosted runtime uses the committed lockfile.

## Safety boundary

No production deployment, credential change, emergency workflow activation, live dispatch integration or real emergency data processing was performed. A passing package audit does not establish operational emergency-response safety.
