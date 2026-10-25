import {
  formsForYear,
  rulesForYear,
  type FormYear,
  type MethodologyRule,
} from "@earnings-proof/domain";
import { FIXTURE_IDS, getFixture } from "@earnings-proof/fixtures";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../../components/page-header";
import { SiteFooter } from "../../../../components/site-footer";
import { SiteHeader } from "../../../../components/site-header";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ formYear: "2023" }, { formYear: "2024" }, { formYear: "2025" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ formYear: string }>;
}) {
  const { formYear } = await params;
  return { title: `${formYear} synthetic methodology profile` };
}

function parseYear(value: string): FormYear | undefined {
  const year = Number(value);
  return year === 2023 || year === 2024 || year === 2025 ? year : undefined;
}

function RuleRow({ rule }: { rule: MethodologyRule }) {
  return (
    <article className="rule">
      <code>{rule.id}</code>
      <div>
        <strong>{rule.title}</strong>
        <p>{rule.formula}</p>
      </div>
      <span
        className={
          rule.status === "implemented"
            ? "status status--implemented"
            : "status status--review"
        }
      >
        {rule.status}
      </span>
    </article>
  );
}

export default async function Page({
  params,
}: {
  params: Promise<{ formYear: string }>;
}) {
  const { formYear } = await params;
  const year = parseYear(formYear);
  if (year === undefined) notFound();
  const rules = rulesForYear(year);
  const forms = formsForYear(year);
  const scenarios = FIXTURE_IDS.map(getFixture).filter(
    (fixture) => fixture.formYear === year,
  );

  return (
    <>
      <SiteHeader />
      <main className="site-main">
        <PageHeader
          kicker={`SYNTHETIC PROFILE · ${year}`}
          title={`${year} rule and fixture coverage.`}
          lede="This page is generated from the domain rule catalog and the versioned fixture package. It is demonstration metadata, not a representation of real tax-form requirements."
        />
        <div className="method-grid">
          <section>
            <h2>Rules applicable to this synthetic profile</h2>
            <p>Supported forms: {forms.map((form) => form.replace("_", " ")).join(", ")}.</p>
            {rules.map((rule) => (
              <RuleRow rule={rule} key={rule.id} />
            ))}
          </section>
          <aside className="method-links">
            <h2>Fixture-authored expectations</h2>
            <p>These labels describe committed fixture expectations, not a live engine run on this page.</p>
            {scenarios.length === 0 ? (
              <p>No synthetic scenario uses this year.</p>
            ) : (
              scenarios.map((fixture) => (
                <div key={fixture.id}>
                  <strong>{fixture.title}</strong>
                  <span>Expected: {fixture.expected.outcome}</span>
                  <span>{fixture.formKind.replace("_", " ")}</span>
                </div>
              ))
            )}
          </aside>
        </div>
        <div className="callout callout--warning">
          <strong>Scope boundary</strong>
          <p>
            These profiles do not encode real tax law, lender policy, valuation
            guidance, or document authenticity. Real form-year tables require
            expert review and are a separate private-pilot gate.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
