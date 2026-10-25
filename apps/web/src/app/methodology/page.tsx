import { METHODOLOGY_RULES } from "@earnings-proof/domain";
import Link from "next/link";
import { PageHeader } from "../../components/page-header";
import { SiteFooter } from "../../components/site-footer";
import { SiteHeader } from "../../components/site-header";

export const metadata = { title: "Methodology" };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className="site-main">
        <PageHeader
          kicker="OPEN METHOD"
          title="The rulebook sits beside the result."
          lede="This catalog is imported from the same domain package used by the app. Implemented and planned rules are labeled separately; every table and scenario is synthetic demonstration material."
        />
        <div className="method-grid">
          <section>
            <h2>Canonical rule catalog</h2>
            {METHODOLOGY_RULES.map((rule) => (
              <article className="rule" key={rule.id}>
                <code>{rule.id}</code>
                <div>
                  <strong>{rule.title}</strong>
                  <p>{rule.summary}</p>
                  <small>{rule.formula}</small>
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
            ))}
          </section>
          <aside className="method-links">
            <h2>Read the details</h2>
            <Link href="/methodology/rounding/">
              <strong>Rounding and money</strong>
              <span>Exact numeric behavior →</span>
            </Link>
            <Link href="/methodology/provenance/">
              <strong>Provenance</strong>
              <span>Current model and planned propagation →</span>
            </Link>
            {[2023, 2024, 2025].map((year) => (
              <Link href={`/methodology/rules/${year}/`} key={year}>
                <strong>{year} synthetic profile</strong>
                <span>Rules and fixture coverage →</span>
              </Link>
            ))}
            <Link href="/limitations/">
              <strong>Limitations</strong>
              <span>What this build cannot conclude →</span>
            </Link>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
