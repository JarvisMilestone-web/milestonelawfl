import type { ReactNode } from "react";
import { PageHero } from "@/components/ui";
import { SITE } from "@/lib/site";

export interface LegalSection {
  title: string;
  body: ReactNode;
}

/** The plain layout shared by the privacy policy and the terms of use. */
export default function LegalDoc({ title, updated, sections }: { title: ReactNode; updated: string; sections: LegalSection[] }) {
  return (
    <div className="page-warm">
      <PageHero eyebrow={["The firm", `Last updated ${updated}`]} title={title} />
      <div className="container-site pb-16 lg:pb-24">
        <div className="panel panel-pad max-w-4xl">
          {sections.map((s, i) => (
            <section key={s.title} className={i > 0 ? "mt-10" : ""}>
              <h2 className="font-serif text-[1.75rem] leading-tight text-navy-900">{s.title}</h2>
              <div className="prose-site mt-3">{s.body}</div>
            </section>
          ))}
          <section className="mt-10">
            <h2 className="font-serif text-[1.75rem] leading-tight text-navy-900">Contact</h2>
            <address className="mt-3 not-italic leading-relaxed text-ink-700">
              {SITE.name}
              <br />
              {SITE.street}
              <br />
              {SITE.city}, {SITE.region} {SITE.postal}
              <br />
              <a href={`tel:${SITE.phones.broward.tel}`} className="link-quiet">
                {SITE.phones.broward.display}
              </a>{" "}
              ·{" "}
              <a href={`tel:${SITE.phones.miamiDade.tel}`} className="link-quiet">
                {SITE.phones.miamiDade.display}
              </a>
            </address>
          </section>
        </div>
      </div>
    </div>
  );
}
