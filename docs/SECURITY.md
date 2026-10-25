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
- The content security policy restricts origins, framing, form actions, and
  browser capabilities.
- CI includes positive and negative controls so a crashing or empty guard does
  not count as a passing guard.

## Planned private-pilot gates

A pilot is a separate Vercel project and origin. Before confidential records
are allowed it requires authentication, tenant isolation, retention and
deletion behavior, isolated document parsing, model-vendor review, prompt
injection controls, independent security review, and counsel-reviewed terms.

## Non-goals

The public build does not detect forged documents, prove identity, or sign
reports.
