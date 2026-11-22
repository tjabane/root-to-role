# Root to Role

Root to Role is a job browser and project-to-skills prototype. The local
[prototype](prototype.html) shows role match bars, job listings, skill links,
and project completion with a sample profile. Job availability is unverified.

The next implementation is a Bun monorepo with a React frontend, an API, and a
background ingestion Lambda. See the [monorepo design](docs/monorepo-architecture.md).
The [V1 specification](docs/spec.md) and [Gold data analysis](docs/gold-analysis.md)
document the source and data quality rules.

## Current local files

- `apps/web/src/` holds the current prototype's scripts, styles, and job snapshot.
  The root `prototype.html` loads those files directly. `sites/root-to-role/` is
  the separate checkout for the existing hosted Site.
- `data/gold/gold.sqlite` is the local database used to refresh the prototype.
  `data/gold/20261121T164526Z/gold.json` is the converted source export that
  can recreate it. Both are ignored by Git.
- `scripts/export_prototype_data.py` refreshes the browser read model:

  ```powershell
  python scripts/export_prototype_data.py
  node apps/web/tests/check.mjs
  ```

The first hosted version is [here](https://root-to-role-prototype.t-tjabane.chatgpt.site)
and is owner-private. Local prototype edits after that deployment have not been
published there.
