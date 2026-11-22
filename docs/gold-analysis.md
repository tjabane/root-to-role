# Local Gold analysis

Database: `data/gold/gold.sqlite` (excluded from Git).

Open it with a SQLite client or Python's built-in `sqlite3` module.
Example queries are in [gold_analysis.sql](../scripts/gold_analysis.sql).

- `gold_records`: all 4,298 exported records, searchable columns, and a complete
  original record in `payload_json`.
- `requirements`: 132,618 extracted requirements with category, priority, value,
  and source evidence. Skills, technologies, qualifications, and experience
  requirements stay distinguishable.
- `experience`: 12,326 entries with minimum/maximum years and source evidence.
- `latest_observations`: 3,208 source observations, selecting the latest extraction
  for each source identity and preferring a repaired version when timestamps tie.
- `observation_skills`: distinct skill/technology requirements per observation
  and priority, with case-insensitive term comparison.
- `required_skill_frequency`: observation counts, employer counts, and counts
  flagged for review for each required skill or technology.
- `import_metadata`: source file, import time, and interpretation notes.

Repeated scrape runs can still contain the same vacancy. These are observation
counts, not distinct current vacancy counts. Current listing status and stable
vacancy identity need the Silver/current-listings join described in the spec.
The frequency view includes unreviewed extractions and does not assert market
coverage or current availability. Term synonyms are not merged.

To rebuild into a new database:

```powershell
python scripts/import_gold_sqlite.py data/gold/20261121T164526Z/gold.json data/gold/gold-new.sqlite
```

The importer refuses to overwrite an existing database and validates row counts,
foreign keys, and SQLite integrity.

## Browser prototypes

Run `python scripts/export_prototype_data.py` to refresh
`apps/web/src/data.js` from SQLite, then open `prototype.html` locally.
The page loads scripts and styles from `apps/web/src/`.

The browser export further collapses repeated observations by source company
and exact canonical vacancy URL, retaining the most recently collected
observation. Invalid or missing URLs fall back to source identity. This is an
approximation of vacancy identity until a Silver/current-listings join is
available. The current export has 708 listings after excluding one record whose
latest Gold status is closed. It includes unknown statuses without claiming
current availability.

Role cards use conservative, title-based engineering rules. Unmatched titles
remain available in All roles and Other / unclassified analytics. Required skill
and technology terms are combined per listing, compared without case differences,
and counted once; preferred requirements and qualifications are excluded.
Synonyms are not merged. The analytics includes unreviewed extractions and shows
how many need review. Counts will differ from the observation-based SQLite views
because the browser adds URL grouping and excludes known closed records.
