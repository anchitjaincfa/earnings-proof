import { ruleById } from "@earnings-proof/domain";
import { PageHeader } from "../../../components/page-header";
import { SiteFooter } from "../../../components/site-footer";
import { SiteHeader } from "../../../components/site-header";

export const metadata = { title: "Provenance" };

const levels = [
  ["User asserted", "A figure typed into a claim sheet."],
  ["Derived", "A value calculated from one or more inputs."],
  [
    "Document stated",
    "A figure present in a built-in synthetic document—not a statement of authenticity.",
  ],
  [
    "Cross-confirmed",
    "Exact agreement across independent groups in synthetic fixture data.",
  ],
] as const;

export default function Page() {
  const propagation = ruleById("EP-PROV-01");
  return (
    <>
      <SiteHeader />
      <main className="site-main">
        <PageHeader
          kicker="METHODOLOGY · EP-PROV"
          title="Agreement and independence are different questions."
          lede="The current build records provenance vocabulary. Weakest-input propagation is explicitly planned until the reconciliation engine ships."
        />
        <section className="provenance-ladder">
          {levels.map(([name, body], index) => (
            <article key={name}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{name}</h2>
                <p>{body}</p>
              </div>
            </article>
          ))}
        </section>
        <div className="callout callout--warning">
          <strong>
            {propagation?.id}: {propagation?.status}
          </strong>
          <p>{propagation?.formula}</p>
          <p>
            No aggregate “percent verified” score is produced. A single score
            could conceal a weak critical input.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
