export const SITE = {
  name: "Earnings Proof",
  eyebrow: "SYNTHETIC-FIRST · PRIVATE RESEARCH DEMO",
  headline: "See the story behind the earnings number.",
  description: "A deterministic workspace for challenging seller claims, tracing every variance, and preparing sharper diligence questions before you commit.",
  disclosure: "This public version uses synthetic data only and does not accept files or real financial records.",
  email: process.env.NEXT_PUBLIC_WAITLIST_EMAIL ?? "",
} as const;

export const NAV = [
  { href: "/how-it-works/", label: "How it works" },
  { href: "/methodology/", label: "Methodology" },
  { href: "/security/", label: "Data boundary" },
  { href: "/limitations/", label: "Limitations" },
] as const;

export const DEMO_STEPS = [
  ["01", "Capture the claim", "Record the seller's stated revenue, adjustments, and basis without silently changing the numbers."],
  ["02", "Map the evidence", "Connect each synthetic claim to a document-stated fact and its independence group."],
  ["03", "Run the tie-out", "Apply explicit tolerances, expose unmatched items, and never plug a residual."],
  ["04", "Review the variance", "See signed differences, weakest-source provenance, and the arithmetic behind every status."],
  ["05", "Prepare the next ask", "Turn gaps into a focused proof-request list and a versioned synthetic report."],
] as const;
