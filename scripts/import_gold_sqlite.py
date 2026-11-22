"""Import a downloaded Gold JSON array into SQLite using only Python's standard library."""
import argparse
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path


def build(source, destination):
    records = json.loads(source.read_text(encoding='utf-8'))
    if destination.exists():
        raise SystemExit(f'Refusing to overwrite existing database: {destination}')
    destination.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(destination)
    connection.execute('PRAGMA foreign_keys = ON')
    try:
        connection.executescript('''
        CREATE TABLE gold_records (
            id INTEGER PRIMARY KEY, pk TEXT NOT NULL, sk TEXT NOT NULL,
            source_pk TEXT, source_sk TEXT, company TEXT, source_company TEXT,
            title TEXT, location TEXT, source_url TEXT, canonical_url TEXT,
            listing_status TEXT, status_as_of TEXT, source_collected_at TEXT,
            extracted_at TEXT, extraction_version TEXT, review_status TEXT,
            requires_review INTEGER, url_repaired_at TEXT,
            payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
            UNIQUE(pk, sk)
        );
        CREATE TABLE requirements (
            id INTEGER PRIMARY KEY, record_id INTEGER NOT NULL REFERENCES gold_records(id),
            ordinal INTEGER NOT NULL, category TEXT, priority TEXT, normalized_value TEXT,
            evidence_field TEXT, evidence_text TEXT,
            payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
            UNIQUE(record_id, ordinal)
        );
        CREATE TABLE experience (
            id INTEGER PRIMARY KEY, record_id INTEGER NOT NULL REFERENCES gold_records(id),
            ordinal INTEGER NOT NULL, minimum_years REAL, maximum_years REAL,
            priority TEXT, wording TEXT, evidence_field TEXT, evidence_text TEXT,
            payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
            UNIQUE(record_id, ordinal)
        );
        CREATE TABLE import_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        ''')
        dumps = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
        fields = ['pk', 'sk', 'sourcePk', 'sourceSk', 'company', 'sourceCompany', 'title',
                  'location', 'sourceUrl', 'canonicalUrl', 'listingStatus', 'statusAsOf',
                  'sourceCollectedAt', 'extractedAt', 'extractionVersion', 'reviewStatus',
                  'requiresReview', 'urlRepairedAt']
        with connection:
            for identifier, record in enumerate(records, 1):
                values = [identifier] + [record.get(field) for field in fields] + [dumps(record)]
                connection.execute('INSERT INTO gold_records VALUES (' + ','.join('?' for _ in values) + ')', values)
                for ordinal, requirement in enumerate(record.get('requirements', [])):
                    evidence = requirement.get('evidence') or {}
                    connection.execute('''INSERT INTO requirements
                        (record_id, ordinal, category, priority, normalized_value,
                         evidence_field, evidence_text, payload_json) VALUES (?,?,?,?,?,?,?,?)''',
                        (identifier, ordinal, requirement.get('category'), requirement.get('priority'),
                         requirement.get('normalizedValue'), evidence.get('field'), evidence.get('text'), dumps(requirement)))
                for ordinal, item in enumerate(record.get('experience', [])):
                    evidence = item.get('evidence') or {}
                    connection.execute('''INSERT INTO experience
                        (record_id, ordinal, minimum_years, maximum_years, priority, wording,
                         evidence_field, evidence_text, payload_json) VALUES (?,?,?,?,?,?,?,?,?)''',
                        (identifier, ordinal, item.get('minimumYears'), item.get('maximumYears'),
                         item.get('priority'), item.get('wording'), evidence.get('field'), evidence.get('text'), dumps(item)))
            metadata = {
                'source_file': str(source.resolve()), 'imported_at': datetime.now(timezone.utc).isoformat(),
                'record_count': str(len(records)),
                'limitations': 'Gold extraction-time statuses only. Source observations are not deduplicated across scrape runs. Frequency views include unreviewed extractions; review before drawing conclusions.',
                'preservation': 'Every original record is preserved in gold_records.payload_json, including skills, technologies, qualifications, source text, and lineage.'
            }
            connection.executemany('INSERT INTO import_metadata VALUES (?,?)', metadata.items())
        connection.executescript('''
        CREATE INDEX records_source ON gold_records(source_pk, source_sk, extracted_at);
        CREATE INDEX records_company ON gold_records(company);
        CREATE INDEX requirements_record ON requirements(record_id);
        CREATE INDEX requirements_term ON requirements(category, priority, normalized_value);
        CREATE INDEX experience_record ON experience(record_id);
        CREATE VIEW latest_observations AS
        SELECT * FROM gold_records WHERE id IN (
            SELECT id FROM (
                SELECT id, ROW_NUMBER() OVER (
                    PARTITION BY source_pk, source_sk
                    ORDER BY extracted_at DESC, url_repaired_at DESC, id DESC
                ) AS version_rank FROM gold_records
            ) WHERE version_rank = 1
        );
        CREATE VIEW observation_skills AS
        SELECT DISTINCT g.id AS observation_id, g.company, g.title, g.requires_review,
               g.review_status, r.priority, trim(r.normalized_value) COLLATE NOCASE AS skill
        FROM latest_observations g JOIN requirements r ON r.record_id = g.id
        WHERE r.category IN ('skill', 'technology')
          AND r.normalized_value IS NOT NULL AND trim(r.normalized_value) <> '';
        CREATE VIEW required_skill_frequency AS
        SELECT skill, COUNT(DISTINCT observation_id) AS observation_count,
               COUNT(DISTINCT company) AS employer_count,
               COUNT(DISTINCT CASE WHEN requires_review = 1 THEN observation_id END) AS flagged_observation_count
        FROM observation_skills WHERE priority = 'required'
        GROUP BY skill COLLATE NOCASE;
        ''')
        expected_requirements = sum(len(record.get('requirements', [])) for record in records)
        expected_experience = sum(len(record.get('experience', [])) for record in records)
        for table, expected in [('gold_records', len(records)), ('requirements', expected_requirements), ('experience', expected_experience)]:
            actual = connection.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
            if actual != expected:
                raise RuntimeError(f'{table}: expected {expected}, got {actual}')
        if connection.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('SQLite integrity check failed')
        if connection.execute('PRAGMA foreign_key_check').fetchall():
            raise RuntimeError('Foreign key check failed')
        summary = {table: connection.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
                   for table in ['gold_records', 'requirements', 'experience', 'latest_observations']}
        print(json.dumps({'database': str(destination.resolve()), 'counts': summary, 'integrity': 'ok'}, indent=2))
    finally:
        connection.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    arguments = parser.parse_args()
    build(arguments.source, arguments.destination)
