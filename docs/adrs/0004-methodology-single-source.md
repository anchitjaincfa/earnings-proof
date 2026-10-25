---
status: implemented
---

# ADR 0004: methodology single source

## Decision

Rule identifiers, formulas, scopes, supported synthetic years, and
implementation statuses live in the domain methodology catalog. Public pages
import that catalog and CI compares the Markdown rule table with it.

## Consequences

A rule cannot silently change in the website or documentation. Planned rules
remain visible but cannot be presented as executed behavior.
