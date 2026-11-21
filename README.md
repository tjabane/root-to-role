# Root to Role

Root to Role starts with a simple job browser: explore technology jobs already
collected by the scraper, search and filter them, and open the original listing
to read more or apply.

The proposed V1 starting page shows role groups with listing counts and common
requirements, so a recent graduate can explore before choosing a role. No
account or upfront career-path selection is required.

## Status

Planning. The [V1 draft specification](docs/spec.md) defines the browsing flow,
data quality rules, and acceptance criteria. Skill trees and personalization
are deferred until actual use reveals a need. Open [prototype.html](prototype.html) locally to try the browsing flow with
fictional sample jobs. The [earlier skill-tree concept](docs/skill-tree-concept.md)
is retained for reference.

## Data source

The initial job data comes from the Gold technology-jobs layer in
[melo-kgodumodumo](https://github.com/tjabane/melo-kgodumodumo). This web
application is a separate project from both that data pipeline and the proposed
job-context MCP server.
