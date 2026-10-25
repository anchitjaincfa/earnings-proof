---
status: implemented
---

# Security

## Implemented public boundary

- Static export: no application API, database, account, or ingestion route.
- Source and output guards reject browser file-reading and upload primitives.
- Claim-sheet mode is blocked from evidence, reconciliation, and report
  commands in the domain layer.
- Full evidence views use versioned synthetic fixtures only.
- Synthetic event logs are stored only in tab-scoped session storage. Replay re-verifies fixture identity, event sequence, reconciliation output, and report fingerprint; corrupt, truncated, swapped, or tampered logs are discarded and regenerated.
- The content security policy restricts origins, framing, form actions, and
  browser capabilities.
- CI includes positive and negative controls so a crashing or empty guard does
  not count as a passing guard.

## CSP limitation

The current static Next.js export permits `'unsafe-inline'` for scripts and
styles. That materially weakens the CSP as an XSS mitigation even though other
directives restrict origins and framing. Removing those allowances with
nonces, hashes, or framework-supported external assets is a separate hardening
gate before any confidential-data pilot. The present CSP must not be described
as strict or sufficient for such a pilot.

## Planned private-pilot gates

A pilot is a separate Vercel project and origin. Before confidential records
are allowed it requires authentication, tenant isolation, retention and
deletion behavior, isolated document parsing, model-vendor review, prompt
injection controls, independent security review, CSP hardening, and
counsel-reviewed terms.

## Non-goals

The public build does not detect forged documents, prove identity, or sign
reports.
