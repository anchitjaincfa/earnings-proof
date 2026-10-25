import { formsForYear, rulesForYear, type FormYear, type MethodologyRule } from "@earnings-proof/domain";
import { FIXTURE_IDS, getFixture } from "@earnings-proof/fixtures";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../../components/page-header";
import { SiteFooter } from "../../../../components/site-footer";
import { SiteHeader } from "../../../../components/site-header";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ formYear: "2023" }, { formYear: "2024" }, { formYear: "2025" }];
}
export async function generateMetadata({ params }: { params: Promise<{ formYear: string }> }) {
  const { formYear } = await params;
  return { title: `${formYear} synthetic fixture coverage` };
}
function parseYear(value: string): FormYear | undefined {
  const year = Number(value);
  return year === 2023 || year === 2024 || year === 2025 ? year : undefined;
}
function RuleRow({ rule }: { rule: MethodologyRule }) {
  return (
    <article className="rule">
      <code>{rule.id}</code>
      <div><strong>{rule.title}</strong><p>{rule.formula}</p></div>
      <span className={rule.status === "implemented" ? "status status--implemented" : "status status--review"}>{rule.status}</span>
    </article>
  );
}
export default async function Page({ params }: { params: Promise<{ formYear: string }> }) {
  const { formYear } = await params;
  const year = parseYear(formYear);
  if (year === undefined) notFound();
  const scenarios = FIXTURE_IDS.map(getFixture).filter((fixture) => fixture.formYear === year);
  const refusals = scenarios.filter((fixture) => fixture.expected.outcome === "refused");
  const supported = scenarios.filter((fixture) => fixture.expected.outcome !== "refused");
  const forms = formsForYear(year);

  if (refusals.length > 0) {
    return (
      <>
        <SiteHeader />
        <main className="site-main">
          <PageHeader
            kicker={`SYNTHETIC COVERAGE · ${year}`}
            title="Coverage is mixed; unsupported profiles are refused."
            lede="A year alone is not a support claim. The catalog supports only the form-year pairs listed here, while fixture-authored refusals remain visible."
          />
          <div className="method-grid">
            <section>
              <h2>Refused profiles</h2>
              {refusals.map((fixture) => (
                <article className="rule" key={fixture.id}>
                  <code>{fixture.fixtureCode}</code>
                  <div><strong>{fixture.formKind.replace("_", " ")} {fixture.formYear}</strong><p>{fixture.subtitle}</p></div>
                  <span className="status status--review">refused</span>
                </article>
              ))}
            </section>
            <aside className="method-links">
              <h2>Catalog-supported forms</h2>
              <p>{forms.map((form) => form.replace("_", " ")).join(", ")}.</p>
              {supported.map((fixture) => (
                <div key={fixture.id}><strong>{fixture.title}</strong><span>Expected: {fixture.expected.outcome}</span><span>{fixture.formKind.replace("_", " ")}</span></div>
              ))}
            </aside>
          </div>
          <div className="callout callout--warning">
            <strong>No 2025-wide rule profile</strong>
            <p>Schedule C 2025 is refused and absent from the supported-pair catalog. The 1120 S scenario does not make Schedule C supported, and neither scenario encodes real tax law or professional guidance.</p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const rules = rulesForYear(year);
  return (
    <>
      <SiteHeader />
      <main className="site-main">
        <PageHeader kicker={`SYNTHETIC COVERAGE · ${year}`} title={`${year} rule and fixture coverage.`} lede="This page is generated from explicit catalog form-year pairs and versioned fixtures. It is demonstration metadata, not a representation of real tax-form requirements." />
        <div className="method-grid">
          <section>
            <h2>Rules for catalog-supported fixture forms</h2>
            <p>Supported forms: {forms.map((form) => form.replace("_", " ")).join(", ")}.</p>
            {rules.map((rule) => <RuleRow rule={rule} key={rule.id} />)}
          </section>
          <aside className="method-links">
            <h2>Fixture-authored expectations</h2>
            <p>These labels are committed fixture expectations, not a live engine run on this page.</p>
            {scenarios.map((fixture) => (
              <div key={fixture.id}><strong>{fixture.title}</strong><span>Expected: {fixture.expected.outcome}</span><span>{fixture.formKind.replace("_", " ")}</span></div>
            ))}
          </aside>
        </div>
        <div className="callout callout--warning"><strong>Scope boundary</strong><p>These views do not encode real tax law, lender policy, valuation guidance, or document authenticity. Real form-year tables require expert review and are a separate private-pilot gate.</p></div>
      </main>
      <SiteFooter />
    </>
  );
}
