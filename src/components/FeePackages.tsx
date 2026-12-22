import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import FeeList from "@/components/FeeList";
import { fee, FEE_PACKAGES, figure, priceNote } from "@/lib/fees";
import type { FeePackage } from "@/lib/fees";

/**
 * The packages on the fees page: each with its figure, what it holds, the other
 * figures for the same package and any add-on with a package rate. Everything
 * is read from the fee register; this file types no figure and no document.
 *
 * The will-side packages sit three across. A trust package holds the most and
 * has the most figures, so it takes the full width below them.
 */

function Holds({ lines, dark, columns }: { lines: readonly string[]; dark: boolean; columns: string }) {
  return (
    <ul className={`grid gap-x-8 gap-y-3 ${columns}`}>
      {lines.map((line) => (
        <li key={line} className={`flex items-start gap-3 text-[1.02rem] leading-snug ${dark ? "text-white/90" : "text-ink-700"}`}>
          <Check size={19} strokeWidth={2.2} aria-hidden className={`mt-0.5 shrink-0 ${dark ? "text-teal-300" : "text-teal-600"}`} />
          {line}
        </li>
      ))}
    </ul>
  );
}

function Heading({ pack, dark }: { pack: FeePackage; dark: boolean }) {
  const item = fee(pack.id);
  return (
    <>
      <p className="eyebrow">
        {item.line}
        {item.featured && (
          <>
            <span aria-hidden className="sep">
              /
            </span>
            Most chosen
          </>
        )}
      </p>
      <h3
        id={`pack-${pack.id}`}
        className={`mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-serif text-[2.3rem] leading-[1.05] sm:text-[2.6rem] ${dark ? "text-white" : "text-navy-900"}`}
      >
        <span>{item.name}</span>
        <span className={dark ? "text-gold-300" : undefined}>{figure(item)}</span>
      </h3>
    </>
  );
}

function Talk({ dark }: { dark: boolean }) {
  return (
    <Link href="/schedule/?topic=wills-trusts" className={dark ? "btn-gold" : "btn-ghost"}>
      Talk it through
      <ArrowRight size={17} aria-hidden />
    </Link>
  );
}

export default function FeePackages() {
  return (
    <div className="grid gap-6 lg:grid-cols-3 lg:gap-7">
      {FEE_PACKAGES.map((pack) => {
        const item = fee(pack.id);
        const addOn = pack.addOn ? fee(pack.addOn) : null;

        if (item.group === "trusts") {
          return (
            <article key={pack.id} id={pack.id} className="panel-navy panel-pad scroll-mt-32 lg:col-span-3" aria-labelledby={`pack-${pack.id}`}>
              <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
                <div className="flex flex-col">
                  <Heading pack={pack} dark />
                  {item.includes && (
                    <div className="mt-6">
                      <Holds lines={item.includes} dark columns="sm:grid-cols-2" />
                    </div>
                  )}
                  <div className="mt-auto hidden pt-8 lg:block">
                    <Talk dark />
                  </div>
                </div>
                <div>
                  {pack.variants.length > 0 && (
                    <>
                      <p className="eyebrow">Other trust packages</p>
                      <div className="mt-1">
                        <FeeList ids={[...pack.variants]} anchors />
                      </div>
                    </>
                  )}
                  {addOn && (
                    <p className="mt-4 rounded-2xl bg-white/[0.07] px-5 py-4 text-[0.98rem] leading-relaxed text-white/85">
                      {addOn.name}, if a property needs one: {priceNote(addOn)}.
                    </p>
                  )}
                  <div className="pt-7 lg:hidden">
                    <Talk dark />
                  </div>
                </div>
              </div>
            </article>
          );
        }

        return (
          <article key={pack.id} id={pack.id} className="panel panel-pad flex scroll-mt-32 flex-col" aria-labelledby={`pack-${pack.id}`}>
            <Heading pack={pack} dark={false} />
            {item.includes && (
              <div className="mt-6">
                <Holds lines={item.includes} dark={false} columns="sm:grid-cols-2 lg:grid-cols-1" />
              </div>
            )}
            {pack.variants.length > 0 && (
              <div className="mt-6 border-t border-navy-900/10 pt-2">
                <FeeList ids={[...pack.variants]} anchors />
              </div>
            )}
            {addOn && (
              <p className="mt-5 rounded-2xl bg-teal-100 px-5 py-4 text-[0.98rem] leading-relaxed text-teal-700">
                {addOn.name}, if a property needs one: {priceNote(addOn)}.
              </p>
            )}
            <div className="mt-auto pt-7">
              <Talk dark={false} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
