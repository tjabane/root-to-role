"""Build the prototypes' shared, local browser dataset from the Gold SQLite database."""
import argparse
import json
import re
import sqlite3
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

ROLE_GROUPS = [
    {'id': 'software', 'name': 'Software Engineering'},
    {'id': 'data', 'name': 'Data Engineering'},
    {'id': 'security', 'name': 'Security Engineering'},
    {'id': 'ml', 'name': 'Machine Learning Engineering'},
]


def classify(title):
    """Conservative title rules; unmatched titles stay outside the four role cards."""
    title = title.casefold()
    # Match engineering paths, not every job mentioning one of these domains.
    if re.search(r'\b(manager|director|head|chief|officer|analyst|scientist|administrator|technician)\b', title):
        return None
    if re.search(r'\b(machine learning|ml|ai|artificial intelligence)\b', title) and re.search(r'\b(engineer|engineering|developer)\b', title):
        return 'ml'
    if re.search(r'\b(security|cybersecurity|cyber security)\b', title) and re.search(r'\b(engineer|engineering|architect|specialist)\b', title):
        return 'security'
    if re.search(r'\b(data|analytics|etl|warehouse|database|bi)\b', title) and re.search(r'\b(engineer|engineering|developer|architect)\b', title):
        return 'data'
    if re.search(r'\b(qa|test|testing|quality assurance)\b', title):
        return None
    if re.search(r'\b(software|developer|full[ -]?stack|front[ -]?end|back[ -]?end|mobile|android|ios|programmer)\b', title):
        return 'software'
    return None


def valid_url(value, collection=None):
    if not isinstance(value, str) or not value.strip():
        return None
    value = value.strip()
    parts = urlsplit(value)
    if parts.scheme not in ('http', 'https') or not parts.hostname or parts.username or parts.password:
        return None
    if value.rstrip('/') == (collection or '').rstrip('/') or parts.path in ('', '/'):
        return None
    return value


def build(database, output):
    with sqlite3.connect(database) as connection:
        connection.row_factory = sqlite3.Row
        observations = [dict(row) for row in connection.execute('SELECT * FROM latest_observations')]
        record_count = connection.execute('SELECT COUNT(*) FROM gold_records').fetchone()[0]
    vacancies = {}
    for row in observations:
        payload = json.loads(row['payload_json'])
        canonical = valid_url(row['canonical_url'], payload.get('collectionUrl'))
        identity = (row['source_company'] or row['company'], canonical) if canonical else (row['source_pk'], row['source_sk'])
        order = (row['source_collected_at'] or '', row['extracted_at'] or '', row['url_repaired_at'] or '', row['id'])
        if identity not in vacancies or order > vacancies[identity][0]:
            vacancies[identity] = (order, row, payload)
    result = []
    closed = 0
    labels = {}
    for _, row, payload in vacancies.values():
        if row['listing_status'] == 'closed':
            closed += 1
            continue
        required = {}
        for item in payload.get('requirements', []):
            term = (item.get('normalizedValue') or '').strip()
            if item.get('priority') == 'required' and item.get('category') in ('skill', 'technology') and term:
                key = term.casefold()
                labels.setdefault(key, term)
                required[key] = True
        wording = list(dict.fromkeys(item.get('wording') for item in payload.get('experience', [])
                                    if item.get('priority') == 'required' and item.get('wording')))
        source = valid_url(row['source_url'], payload.get('collectionUrl'))
        result.append({
            'id': str(row['id']), 'role': classify(row['title'] or ''),
            'title': row['title'] or 'Title unavailable',
            'company': row['company'] or row['source_company'] or 'Company unknown',
            'location': row['location'], 'sourceUrl': source or valid_url(row['canonical_url'], payload.get('collectionUrl')),
            'seen': row['source_collected_at'] or row['extracted_at'] or '',
            'status': row['listing_status'] or 'unknown',
            'required': list(required) if isinstance(payload.get('requirements'), list) else None,
            'experience': '; '.join(wording[:2]) or None,
            'requiresReview': bool(row['requires_review']),
        })
    for job in result:
        if job['required'] is not None:
            job['required'] = [labels[key] for key in job['required']]
    result.sort(key=lambda job: (job['seen'], job['id']), reverse=True)
    metadata = {
        'generatedAt': datetime.now(timezone.utc).isoformat(),
        'sourceRecords': record_count, 'sourceObservations': len(observations),
        'vacancyCount': len(result), 'excludedClosed': closed,
        'snapshotDate': max((job['seen'][:10] for job in result), default=None),
        'reviewCount': sum(job['requiresReview'] for job in result),
        'unclassifiedCount': sum(job['role'] is None for job in result),
        'deduplication': 'Latest source observation per company and exact vacancy URL; source identity fallback.',
        'roleMapping': 'Conservative title-based rules; unmatched roles remain in All roles analytics.',
        'status': 'Gold extraction-time status only; current availability is not verified.',
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    content = '// Generated by scripts/export_prototype_data.py from local Gold SQLite.\n'
    for name, value in [('roleGroups', ROLE_GROUPS), ('datasetMetadata', metadata), ('jobs', result)]:
        content += f'const {name} = ' + json.dumps(value, ensure_ascii=True, separators=(',', ':')) + ';\n'
    output.write_text(content, encoding='utf-8')
    print(json.dumps({'output': str(output), 'metadata': metadata, 'roleCounts': dict(Counter(job['role'] or 'other' for job in result))}, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database', type=Path, default=Path('data/gold/gold.sqlite'))
    parser.add_argument('--output', type=Path, default=Path('apps/web/src/data.js'))
    arguments = parser.parse_args()
    build(arguments.database, arguments.output)
