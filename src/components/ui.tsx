import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Fragment } from "react";
import type { ReactNode } from "react";

/** The small gold line above a heading: "PRICING / SAMPLE FEES". */
export function Eyebrow({ parts, className = "" }: { parts: string[]; className?: string }) {
  return (
    <p className={`eyebrow ${className}`}>
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 && (
            <span aria-hidden className="sep">
              /
            </span>
          )}
          {part}
        </Fragment>
      ))}
    </p>
  );
}

/** The opening of an inner page: eyebrow, a large serif line, one sentence. */
export function PageHero({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string[];
  title: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="container-site pb-10 pt-14 sm:pt-16 lg:pt-20">
      <Eyebrow parts={eyebrow} className="rise" />
      <h1 className="display rise mt-5 max-w-5xl text-balance" style={{ ["--d" as string]: "60ms" }}>
        {title}
      </h1>
      {lede && (
        <p className="lede rise mt-6 max-w-3xl text-pretty" style={{ ["--d" as string]: "120ms" }}>
          {lede}
        </p>
      )}
      {children}
    </div>
  );
}

/** One line in a panel: an icon tile, a title, a sentence and a chevron. */
export function RowLink({
  href,
  icon: Icon,
  title,
  sub,
  external = false,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  sub?: string;
  external?: boolean;
}) {
  const inner = (
    <>
      <span className="tile">
        <Icon size={22} strokeWidth={1.7} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="row-title">{title}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
      {external ? (
        <ArrowUpRight size={18} aria-hidden className="row-chevron shrink-0 opacity-70" />
      ) : (
        <ChevronRight size={18} aria-hidden className="row-chevron shrink-0 opacity-70" />
      )}
    </>
  );
  return external ? (
    <a href={href} rel="noopener" className="row">
      {inner}
    </a>
  ) : (
    <Link href={href} className="row">
      {inner}
    </Link>
  );
}

/** A row that states a fact and leads nowhere. */
export function RowFact({ icon: Icon, title, sub, id }: { icon: LucideIcon; title: string; sub?: string; id?: string }) {
  return (
    <div className="row scroll-mt-32" id={id}>
      <span className="tile">
        <Icon size={22} strokeWidth={1.7} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="row-title">{title}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
    </div>
  );
}

/** Structured data for search engines, written as one script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
