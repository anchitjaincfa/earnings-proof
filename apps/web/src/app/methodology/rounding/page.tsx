import { METHODOLOGY_RULES } from "@earnings-proof/domain";
import { PageHeader } from "../../../components/page-header";
import { SiteFooter } from "../../../components/site-footer";
import { SiteHeader } from "../../../components/site-header";

export const metadata = { title: "Rounding and money" };

export default function Page() {
  const numericRules = METHODOLOGY_RULES.filter(
    (rule) => rule.scope === "numeric",
  );
  return (
    <>
      <SiteHeader />
      <main className="site-main">
        <PageHeader
          kicker="METHODOLOGY · EP-NUM"
          title="Money stays in whole cents."
          lede="These are implemented numeric rules imported from the domain package. They describe arithmetic—not tax, accounting, valuation, or lending guidance."
        />
        <section className="prose-card">
          {numericRules.map((rule) => (
            <article key={rule.id}>
              <h2>
                {rule.id} · {rule.title}
              </h2>
              <p>{rule.summary}</p>
              <div className="formula">
                <span>implemented formula</span>
                <strong>{rule.formula}</strong>
                <small>
                  Source: packages/domain/src/methodology/catalog.json
                </small>
              </div>
            </article>
          ))}
          <h2>Boundary behavior</h2>
          <ul className="check-list">
            <li>Money is bounded to ±10¹³ cents.</li>
            <li>Rates use integer parts per million.</li>
            <li>A third decimal is rejected rather than silently rounded.</li>
            <li>Negative zero and noncanonical numeric strings are rejected.</li>
            <li>
              An independent Python rational oracle checks 1,894 committed
              vectors, including negative and tie cases.
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
