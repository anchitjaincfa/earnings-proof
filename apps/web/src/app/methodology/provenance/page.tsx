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
    "An input label for synthetic facts supported by distinct independence groups. Matching duplicate values are treated as corroborating rather than additive, but result provenance still reflects the weakest input—including the user-asserted claim.",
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
          lede="The reconciliation engine applies weakest-input provenance to every result and total. Provenance describes support in synthetic fixture data; it does not authenticate a document."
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
