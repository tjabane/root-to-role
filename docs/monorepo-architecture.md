# Root to Role monorepo design

**Status:** Proposed architecture for the next implementation step. No AWS resources
are provisioned by this document.

## Goal

Keep the current role bars, job browser, skill links, and project completion flow.
Build and test the frontend and API together, then deploy small changes quickly.
The scraper remains in `melo-kgodumodumo` and uploads a complete source export
for the ingestion Lambda to transform. The current prototype and its 2026-11-21 snapshot remain
the visual and data reference during migration.

## Repository shape

```text
root-to-role/
  package.json           # Bun workspace and shared scripts
  bun.lock               # single committed dependency lockfile
  apps/
    web/
      src/               # React + Vite + TypeScript app; migrate existing HTML/CSS
      tests/             # component and browser interaction tests
    api/
      src/               # TypeScript HTTP API and local development server
      tests/             # route and API contract tests
    ingest/
      src/               # background Lambda: source export to application snapshot
      tests/             # transformation, idempotency, and failure tests
  packages/
    contracts/
      src/               # API and source-export schemas, shared types
      tests/
    domain/
      src/               # role grouping, skill normalization, scoring, project rules
      tests/
  infra/
    src/                 # TypeScript AWS CDK stack for web, API, and S3 buckets
    tests/               # infrastructure assertions
  tests/
    fixtures/            # small synthetic exports shared across packages
    e2e/                 # web + local API end-to-end checks
  scripts/
    export_prototype_data.py  # existing Gold-to-read-model adapter, then JSON export
  docs/
    monorepo-architecture.md
  prototype.html         # local design reference until the new web app replaces it
```

Use one Bun workspace and a committed `bun.lock` at the repository root. Use
`bun install`, `bun run dev`, `bun test`, and `bun run build` for local work and CI.
Run web and API locally together with one dev command. Keep the domain package
independent of browser, Lambda, and AWS code so the score shown in the UI and the
score returned by the API use the same rules. Keep the existing `sites/root-to-role`
checkout intact until the AWS web app is verified; it is a separate hosted Site.
Keep executable application code under each package's `src/`; put test code,
fixtures, and test configuration in `tests/`. Build output goes to `dist/`.
Use React for the changing score bars and project controls, Vite with Bun for
fast local feedback, and TypeScript for shared API contracts. Bundle the API
and ingestion handlers with Bun for an AWS managed Node.js Lambda runtime.
AWS does not list Bun as a managed Lambda runtime; this keeps production
packaging simple while using Bun throughout development. Keep styling close to
the current prototype while moving it.

## AWS deployment

```text
Browser
  ├─ / and assets ──> CloudFront ──> private S3 web bucket
  └─ /api/* ─────────> CloudFront ──> API Gateway HTTP API ──> Lambda
                                                           └─ S3 published job snapshot

Scraper export ──> S3 incoming/ ──> ingestion Lambda ──> S3 snapshots/<version>.json
                                               └─────────> S3 current.json pointer
```

Use a private S3 bucket and CloudFront origin access control for static assets.
Route `/api/*` to API Gateway through the same CloudFront distribution so the web
app uses relative API URLs. Keep the API function stateless. It reads the published
snapshot named by `current.json`. Cache the parsed snapshot inside a warm Lambda
instance and check the pointer periodically so new jobs become visible without
redeploying the API. The pointer changes only after a new snapshot is validated
and written. A failed transform leaves the prior snapshot available. Deploy the web assets with long cache lifetimes for hashed files and a
short lifetime for `index.html`.

## Ingestion Lambda

The upstream pipeline uploads a complete, versioned export to the private
`incoming/` prefix. An S3 object-created event invokes `apps/ingest`. The input
contract must include enough fields to resolve stable vacancy identity, current
lifecycle state, source URL, extraction lineage, review flags, timestamps, and
required versus preferred skills. Agree this contract with the upstream pipeline
before coding the transform; Gold records alone cannot establish current status.

The Lambda validates the export, deduplicates vacancies, applies the conservative
role mapping, normalizes skills, excludes known-closed listings, preserves unknown
status, and writes a compact application snapshot under `snapshots/<version>.json`.
It writes counts and provenance in the snapshot metadata. It then advances
`current.json` only if validation passes and the source export is newer than the
currently published one. Processing the same object twice must produce the same
snapshot. Alert on transform failures, and keep failed inputs for inspection.

Trigger only on `incoming/`, never on the output prefix. S3 notifications can be
duplicated or arrive out of order, so version checks and idempotent writes are
part of the design. Keep the web asset bucket separate from source and published
job data. Do not upload the raw SQLite database, raw Gold payloads, or GitHub
access tokens into the web bucket.

For the first migration, upload the existing export through this path manually.
Automate the upload from the upstream scraper after the source contract and
current-listings join are verified. Do not label a listing open until lifecycle
data supports that claim.

There is no database in the first slice: the job catalog is a published read model,
and completed projects are kept in browser storage as they are today. When users
need to sign in and keep progress across devices, add a user-owned progress store
behind the API. That decision should follow actual access patterns and privacy
requirements. GitHub profile import then becomes a separate, consented server
flow; repository evidence is a clue about skills, not proof of proficiency.

## API contract, first slice

All responses include `snapshotVersion` so the frontend can show what data it
used. Validate and cap query parameters and request bodies at the API boundary.

| Route | Purpose |
| --- | --- |
| `GET /api/v1/roles` | Named roles, total listing count, assessed count, and snapshot date. |
| `GET /api/v1/jobs?role=&location=&q=&limit=&offset=` | Search, filter, sort, and page listings; includes unclassified jobs under `role=all`. |
| `GET /api/v1/skills?role=` | Reviewed required-skill frequencies and coverage. |
| `GET /api/v1/projects` | Project names and target skills. |
| `POST /api/v1/scorecard` | Given a sample profile and completed project IDs, return matched/total jobs per role and project-to-role listing counts. No profile is stored. |

The scorecard's numerator counts a reviewed listing only when all extracted
required skills meet the prototype's level threshold. Its denominator is all
listings in that role, so the result is **skill coverage**, not job eligibility.
Return `assessed` separately to make missing or flagged extraction data visible.
Project-to-role tag counts use a different rule: the number of reviewed listings
requiring **at least one** of that project's skills. Never use those tag counts as
the matched-jobs numerator. Project completion adds one level to each target
skill, capped at three; completed projects stack. Version these scoring rules in
`packages/domain` and include the version in scorecard responses.

## Fast iteration path

1. Establish the workspace, shared contracts, and test fixtures in `tests/`.
   Use the existing browser export to exercise the first ingestion transform.
2. Move the prototype into `apps/web` with the same layout and interactions.
   Point it at the local API, with a clear sample profile label.
3. Implement ingestion and API tests, including review exclusions, deduplication,
   combined filters, cumulative project completion, duplicate events, and
   out-of-order exports.
4. Add the CDK stack and a deployment pipeline that runs checks, builds the web
   and both Lambdas, deploys the API, and uploads the web. Ingest a first export
   through `incoming/`.
   Use separate dev and production configurations.
5. Compare displayed counts against the current 708-listing snapshot before
   switching traffic. Add GitHub import and durable progress only after the
   browser and score rules work with real use.

The first useful slice can be tested locally without AWS credentials. Deploy only
after the API and UI agree on the same snapshot and scorecard fixtures.

AWS references: [CloudFront access to private S3 origins](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html),
[Lambda with API Gateway](https://docs.aws.amazon.com/lambda/latest/dg/services-apigateway.html),
and [CloudFront with S3 and an API origin](https://docs.aws.amazon.com/solutions/improved-single-page-application-performance-using-amazon-cloudfront/).
Ingestion references: [S3 events invoking Lambda](https://docs.aws.amazon.com/lambda/latest/dg/with-s3.html),
[S3 notification ordering and duplicates](https://docs.aws.amazon.com/AmazonS3/latest/userguide/notification-how-to-event-types-and-destinations.html).
Frontend and toolchain references: [Vite React TypeScript template](https://vite.dev/guide/),
[Bun workspaces](https://bun.sh/docs/pm/workspaces), and
[Bun build targets](https://bun.sh/docs/bundler).
Runtime reference: [AWS Lambda managed runtimes](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html).

## Boundaries and decisions to revisit

- The initial catalog is small enough for a snapshot-backed API. If search or
  refresh latency becomes a problem, measure it before choosing a search index
  or database.
- GitHub import needs user consent, token handling on the server, and a way to
  review inferred skill levels. It does not block the anonymous job browser.
- This design does not provision AWS, connect to the upstream scraper, or change
  the currently deployed Site.
