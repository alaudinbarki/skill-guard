# 05 — Backend Schema Doc

Status: FILLED 2026-12-08 — N/A by design, recorded rather than left blank.

## 1. Data store

None. skill-guard holds no state between runs: no database, no cache, no queue, no object
storage. Each invocation reads the target folder (and, with `--check-deps`, two public package
registries over HTTPS) and prints a report to stdout. There is nothing to back up and nothing to
migrate.

## 2–3. Entities / relationships

Not applicable — no persisted entities exist. The closest things to "entities" are the in-memory
JS objects `findings[]` and the final report object, both scoped to a single process run and
discarded on exit.

## 4. Tenancy, roles and authorization

Not applicable — single local process, no multi-tenancy, no roles, no session. The enumeration
rule (identical response whether or not a record exists) does not apply: the only "identifier"
accepted is a local filesystem path supplied by whoever is already running the process on their
own machine, not an untrusted remote caller.

## 5. Indexes and constraints

Not applicable — no database.

## 6. Retention and erasure

Not applicable — nothing is stored past the lifetime of one CLI invocation. If the paid-audit
service (`OFFER.md`) later stores submitted skills or reports (e.g. for a web-delivered batch
tier), this doc must be filled for real at that point, with an explicit retention window and
deletion path.

## 7. Secrets at rest

None held by this tool. It *reads about* other software's handling of secrets (that's the
`exfil-env-to-network` / `reads-credential-files` rules) but stores none of its own.

## 8. API contracts

None — no network-exposed interface. See `02-technical-requirement.md` §4 for the CLI's actual
surface (flags, not endpoints).

## 9. Hazards

- If a future web/API tier is built, this doc becomes load-bearing and must be filled from the
  real schema at that time — do not reuse this "N/A" status past that point.

## 10. Links

`02-technical-requirement.md`, `03-app-flow.md`, `06-implementation-plan.md`
