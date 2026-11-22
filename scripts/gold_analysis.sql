-- Most required skills and technologies, one extraction per source observation.
-- Counts may still include the same vacancy across different scrape runs.
-- Unreviewed extractions are included; flagged counts show records needing review.
SELECT skill, observation_count, employer_count, flagged_observation_count
FROM required_skill_frequency
ORDER BY observation_count DESC, skill
LIMIT 25;

-- Employers and observation coverage.
SELECT company, COUNT(*) AS observations,
       SUM(requires_review = 1) AS flagged_observations
FROM latest_observations
GROUP BY company
ORDER BY observations DESC;

-- Inspect the original evidence for one required skill.
SELECT g.title, g.company, g.source_url, g.review_status,
       r.category, r.normalized_value, r.evidence_text
FROM latest_observations g
JOIN requirements r ON r.record_id = g.id
WHERE r.priority = 'required'
  AND r.category IN ('skill', 'technology')
  AND r.normalized_value = 'Python' COLLATE NOCASE
ORDER BY g.company, g.title;
