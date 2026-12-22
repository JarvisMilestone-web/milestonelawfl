import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import { fee, figure } from "@/lib/fees";

/**
 * "Compare the scope first": a will on its own beside a full plan, so a
 * visitor sees what each fee covers before comparing the two numbers.
 * Both figures come from the fee register.
 */

type Line = { title: string; sub: string; included: boolean };

function Lines({ lines }: { lines: Line[] }) {
  return (
    <ul className="mt-6">
      {lines.map((l) => (
        <li key={l.title} className="row !py-[1.15rem]">
          <span className="tile">
            {l.included ? <Check size={22} strokeWidth={1.8} aria-hidden /> : <Minus size={22} strokeWidth={1.8} aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="row-title">
              {l.title}
              <span className="sr-only">{l.included ? ": included" : ": not included"}</span>
            </span>
            <span className="row-sub">{l.sub}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function ScopeCompare() {
  const alone = fee("will");
  const plan = fee("estate-plan");
  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <section className="panel panel-pad" aria-labelledby="scope-alone">
          <p className="eyebrow">Standalone</p>
          <h3 id="scope-alone" className="mt-3 flex flex-wrap items-baseline gap-x-5 font-serif text-[2.6rem] leading-none text-navy-900 sm:text-[3.1rem]">
            Will only <span>{figure(alone)}</span>
          </h3>
          <Lines
            lines={[
              { title: "Last will", sub: "Prepared and signed with an attorney", included: true },
              { title: "Financial authority", sub: "Separate unless included in writing", included: false },
              { title: "Medical decisions", sub: "Ask about a separate package", included: false },
            ]}
          />
          <Link href="/wills/" className="btn-ghost mt-8">
            Review this scope
            <ArrowRight size={17} aria-hidden />
          </Link>
        </section>

        <section className="panel-navy panel-pad" aria-labelledby="scope-plan">
          <p className="eyebrow">Comprehensive</p>
          <h3 id="scope-plan" className="mt-3 flex flex-wrap items-baseline gap-x-5 font-serif text-[2.6rem] leading-none text-white sm:text-[3.1rem]">
            Will plan <span>{figure(plan)}</span>
          </h3>
          <Lines
            lines={[
              { title: "Last will", sub: "Review goals and signing", included: true },
              { title: "Financial authority", sub: "Discuss the agent and a backup", included: true },
              { title: "Medical documents", sub: "Discuss care instructions", included: true },
            ]}
          />
          <Link href="/schedule/" className="btn-gold mt-8">
            Prepare my call
            <ArrowRight size={17} aria-hidden />
          </Link>
        </section>
      </div>
      <p className="notice-teal mt-6">
        Examples for one person. For a joint trust, a special deed or unusual circumstances, request a written scope and fee.
        Recording and other outside charges are separate.
      </p>
    </div>
  );
}
