# Root to Role - V1 specification

**Status:** Draft; role overview is the proposed starting experience.
**Date:** 2026-11-21
**Scope:** Browse jobs already collected by the scraper.

## Problem

The scraper already collects technology jobs, but reviewing those jobs still
requires effort. V1 makes that collection easy to explore and provides links
to the original listings. Use it for a real job search and let observed
friction guide later features.

A recent graduate may not yet know which roles to target. The starting page
should help them discover available roles and understand their requirements
without first completing a profile or choosing a career path.

## Proposed experience

1. Open the app and see the available role groups, their listing counts, and
   a short summary of common requirements for each group.
2. Pick a role to see its listings. Also offer an All jobs view for browsing
   without selecting a role.
3. Search or filter the listings, inspect the available job information, and
   open the original job page to read more or apply.

Selecting interests is an optional filter, not onboarding. No account is
required for V1. Picking a role narrows the current view; it does not commit
the user to a career path.

## Starting page

Each role group shows:

- A readable role name and the number of distinct listings in the group.
- A few common required skills or qualifications, based on the collected jobs.
- A link to browse that group's listings.

Show when the data was last refreshed. Explain that counts describe the jobs
collected by this scraper, rather than the whole market. A count is not a count
of graduate opportunities unless experience requirements support that label.

Group jobs using a small, reviewable role mapping based on available titles
and extracted information. Keep unclassified jobs accessible in All jobs.
The four earlier engineering archetypes are a possible grouping hypothesis;
they are not a required onboarding step or a reason to exclude other jobs.
Choose the initial role groups after inspecting actual collected listings.

For common requirements, count each vacancy once per requirement. Show the
count and denominator, for example 8 of 12 listings with extracted requirements.
Also show extraction coverage against the group's total. Keep required and
preferred requirements separate. Do not imply a complete career curriculum or
that a frequent requirement guarantees eligibility. If usable extraction data
is absent, say requirements are unavailable rather than inventing a summary.

## Listings view

- Show title, company, location when available, experience requirements when
  available, listing status, last-seen date, and a job-specific source link.
- Support keyword search over title, company, and available extracted skills.
- Support role and location filters. Combine filters with search, show the
  result count, and provide a clear way to reset them.
- Preserve the selected role and search state when returning from a listing.
- Use pagination or Load more so the full collection remains accessible.
- Default to most recently seen, with a stable tie-breaker.
- Distinguish jobs explicitly accepting graduates or requiring no experience
  from jobs with unknown experience requirements. Do not infer suitability
  from a title alone. An experience filter can follow once data quality is
  confirmed; it is not required for the first slice.

Selecting a listing exposes available requirements and its original link.
This can be an expanded card or a detail view; a separate detail page is not
required. Opening the source takes the user to the employer or source site.
The app does not submit an application.

## Status and empty states

Default browsing includes confirmed-open listings. Provide a clearly labelled
way to include listings whose current status is unknown; role counts and
requirement summaries must use the same status scope as the listings view.
Closed listings are excluded from V1 browsing. If the source cannot establish
any open listings, show that explicitly and offer to browse unknown-status
jobs without presenting them as confirmed open.

Distinguish loading, no collected jobs, no filter matches, and data-fetch
failure. Offer reset filters for no matches and retry for a fetch failure.
Missing location, experience, salary, or requirements remain unknown.
A listing without a valid job-specific link can show its available information
but must not offer a misleading application link.

## Data and boundaries

Reuse the existing Gold technology-jobs data from melo-kgodumodumo. The scraper
and proposed job-context MCP server remain separate projects. V1 needs a small
read interface for summaries and listings, not a new collection pipeline.

Carry forward these existing project data-contract requirements; verify field
availability against the upstream implementation before building the adapter:

- Resolve Gold sourcePk/sourceSk through Silver to its stable identityKey.
  Deduplicate extraction versions and repeated scrapes before counting or
  displaying vacancies. Count one vacancy once within each role group; if it
  belongs to several groups, do not sum group counts as a global total.
- Use CurrentListingsTable for current lifecycle state. Gold listingStatus
  and statusAsOf describe extraction-time observations. Preserve unknown state.
- Use a repaired, job-specific sourceUrl or valid vacancy canonicalUrl.
  A collectionUrl is not an application link.
- Retain extraction lineage and review status. Exclude uncertain requirement
  extractions from common-requirement summaries.
- Render source content as text, with concise readable fields. Preserve
  required versus preferred requirements and missing values.

The web client consumes a read model that supplies role summaries, searchable
listings, pagination, and refresh metadata. Start with the simplest read model
that fits the actual collection; do not scan upstream tables per interaction.
The database or search technology and refresh schedule are implementation
choices after inspecting the existing pipeline.

Existing contract references:

- [Gold schema](https://github.com/tjabane/melo-kgodumodumo/blob/master/infra/README.md)
- [Listing lifecycle](https://github.com/tjabane/melo-kgodumodumo/blob/master/docs/job-lifecycle.md)
- [Historical URL audit](https://github.com/tjabane/melo-kgodumodumo/blob/master/docs/job-url-audit-2026-11-05.md)

## Acceptance criteria

- A visitor can browse without signing in or selecting interests first.
- The starting page shows role groups, distinct listing counts, and supported
  common requirements, or an explicit unavailable state.
- Selecting a role shows matching listings; All jobs includes unclassified jobs.
- Search and role/location filters compose correctly, report the result count,
  and can be reset. Pagination reaches all matching listings.
- Listings show available company, location, experience, status, and freshness
  information and let the visitor open a valid original job link when present.
- Duplicate source observations do not inflate listings or requirement counts.
- Unknown-status jobs are labelled and can be browsed separately; unknown
  experience is not labelled graduate-friendly.
- Counts and summaries agree with the active listing scope.
- Loading, empty, no-match, missing-data, and failure states are distinguishable.

## Outside V1

Skill trees, mandatory archetype selection, GitHub sign-in and repository
analysis, skill-gap scoring, learning recommendations, application tracking,
automated applications, and weekly experiment dashboards are deferred.
The [earlier skill-tree concept](skill-tree-concept.md) preserves those ideas
for reference. The local prototype.html demonstrates the V1 browsing flow with fictional jobs;
it does not yet connect to the scraper.

## Validate through use

Use the app for the owner's own job search. Record where browsing becomes
frustrating and what information is missing. In particular, check whether role
groups help discovery, whether common requirements help a recent graduate
choose what to inspect, and whether experience data is reliable enough for a
graduate filter. These are hypotheses to validate, not evidence of demand.

Before implementation, inspect the collected data to settle the initial role
mapping, extraction coverage, available location values, lifecycle coverage,
and the cheapest suitable read interface. Do not block basic browsing on
personalization or a complete career taxonomy.
