import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FileSearch,
  HeartPulse,
  House,
  Landmark,
  Layers,
  ListChecks,
  Network,
  Phone,
  ScrollText,
} from "lucide-react";
import Photo from "@/components/Photo";
import ScopeCompare from "@/components/ScopeCompare";
import { Eyebrow, JsonLd, RowLink } from "@/components/ui";
import { LANGUAGES, SITE, SITE_URL } from "@/lib/site";

const team = [
  { initials: "NM", name: "Neil Alan Milestone, Esq.", bar: "Florida Bar No. 309966", role: "Probate, trusts and real property" },
  { initials: "JM", name: "Jan Muroff Milestone, Esq.", bar: "Florida Bar No. 309958", role: "Estate planning and real estate" },
  { initials: "TT", name: "Tetyana Tyshchenko", bar: null, role: "Legal secretary and paralegal. Russian and Ukrainian." },
];

const firstCall = [
  { n: "01", title: "It is free.", body: "The first call costs nothing and you are under no obligation afterwards." },
  { n: "02", title: "Twenty minutes, by phone.", body: "You pick the time. An attorney calls the number you give." },
  { n: "03", title: "It creates no engagement.", body: "The firm represents you only after a written agreement." },
  { n: "04", title: "Bring questions, not documents.", body: "A broad topic is enough. Please keep records until the firm asks for them." },
  { n: "05", title: "English, Russian or Ukrainian.", body: "Ask for Russian or Ukrainian when you book and we confirm who is available." },
];

export default function HomePage() {
  return (
    <>
      {/* ── Front door ──────────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-ivory-100 lg:min-h-[44rem] lg:bg-navy-900">
        <div className="lg:absolute lg:inset-0 lg:-z-10">
          <Photo
            name="family-1"
            alt="Three generations of a family at home in South Florida"
            sizes="100vw"
            priority
            className="h-[64vw] max-h-[27rem] w-full object-cover object-[60%_30%] lg:h-full lg:max-h-none lg:object-[70%_22%]"
          />
          {/* The veil lets the headline sit on the photograph without hiding the family. */}
          <div
            aria-hidden
            className="absolute inset-0 hidden lg:block"
            style={{
              background:
                "linear-gradient(90deg, rgba(6,13,26,0.95) 0%, rgba(8,21,39,0.86) 30%, rgba(8,21,39,0.42) 58%, rgba(8,21,39,0.08) 100%), linear-gradient(0deg, rgba(6,13,26,0.92) 0%, rgba(6,13,26,0) 34%)",
            }}
          />
        </div>

        <div className="container-site flex flex-col pb-12 pt-9 lg:min-h-[44rem] lg:pb-0 lg:pt-28">
          <div className="max-w-[44rem]">
            <p className="eyebrow rise lg:!text-gold-300">
              <span className="hidden sm:inline">
                Hallandale Beach
                <span aria-hidden className="sep">/</span>
                Serving South Florida since {SITE.since}
              </span>
              <span className="sm:hidden">South Florida · Since {SITE.since}</span>
            </p>
            <h1
              className="rise mt-5 font-serif text-[2.9rem] leading-[1.02] tracking-[-0.02em] text-navy-900 sm:text-[4rem] lg:text-[5.4rem] lg:text-white"
              style={{ ["--d" as string]: "70ms" }}
            >
              Protect your family.
              <br />
              <em className="italic text-gold-600 lg:text-gold-300">Plan for your home.</em>
            </h1>
            <p
              className="rise mt-6 max-w-[36rem] text-[1.14rem] leading-relaxed text-ink-500 lg:text-[1.3rem] lg:text-white/80"
              style={{ ["--d" as string]: "140ms" }}
            >
              Talk with an attorney about a will, a trust or the deed to your Florida property. Start with a free
              20-minute call.
            </p>
            <div className="rise mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center" style={{ ["--d" as string]: "210ms" }}>
              <Link href="/schedule/" className="btn-gold !px-8 !py-4 !text-[1.05rem]">
                Choose a time
                <CalendarDays size={19} aria-hidden />
              </Link>
              <Link href="/pricing/" className="btn-ghost !px-8 !py-4 !text-[1.05rem] lg:hidden">
                Compare fees
                <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/pricing/" className="btn-gold-outline hidden !px-8 !py-4 !text-[1.05rem] lg:inline-flex">
                Compare fees
                <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
          </div>

          {/* Four ways in, along the foot of the photograph */}
          <nav aria-label="Start here" className="mt-auto hidden border-t border-white/25 lg:block">
            <ul className="flex items-center justify-between gap-6 py-8 text-[1.08rem] text-white">
              {[
                { href: "/wills/", label: "Make a will or trust", Icon: BookOpen },
                { href: "/real-estate-law/", label: "Buy, sell or transfer", Icon: House },
                { href: "/tools/meeting-planner/", label: "Prepare my questions", Icon: ListChecks },
              ].map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link href={href} className="group flex items-center gap-3 text-white no-underline">
                    <Icon size={24} strokeWidth={1.5} aria-hidden className="text-white/85" />
                    <span className="border-b border-transparent transition-colors group-hover:border-gold-300">{label}</span>
                    <ArrowUpRight size={16} aria-hidden className="text-white/70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
              <li>
                <a href={`tel:${SITE.phones.broward.tel}`} className="flex items-center gap-3 font-semibold text-white no-underline hover:text-gold-300">
                  <Phone size={22} strokeWidth={1.5} aria-hidden />
                  {SITE.phones.broward.display}
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </section>

      {/* ── Find your path ──────────────────────────────────────────────── */}
      <section className="page-warm py-16 sm:py-20 lg:py-24" aria-labelledby="paths">
        <div className="container-site">
          <Eyebrow parts={["Our services"]} />
          <h2 id="paths" className="display mt-5">
            What brings you <em>here?</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Choose the situation that feels closest. You can speak to the office if you are unsure.
          </p>

          <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-8">
            <div className="panel panel-pad">
              <h3 className="title-lg">Plan for someone you love.</h3>
              <div className="mt-4">
                <RowLink href="/wills/" icon={ScrollText} title="Write or update a will" sub="Guardians, gifts and a signing appointment" />
                <RowLink href="/wills/#incapacity" icon={HeartPulse} title="Make a plan for incapacity" sub="Health decisions and financial authority" />
                <RowLink href="/trusts/" icon={Network} title="Set up or review a trust" sub="Terms, ownership and funding" />
              </div>
            </div>
            <div className="panel-navy panel-pad">
              <h3 className="title-lg">Make a move with confidence.</h3>
              <div className="mt-4">
                <RowLink href="/real-estate-law/" icon={FileSearch} title="Review a purchase or sale" sub="Contract questions and key dates" />
                <RowLink href="/real-estate-law/#deeds" icon={House} title="Transfer a home" sub="Deeds, ownership and recording" />
                <RowLink href="/title-company/" icon={Landmark} title="Find title services" sub="Visit the separate company without sending a file" />
              </div>
            </div>
          </div>

          <p className="notice-amber mt-6">
            <strong className="font-semibold">Facing a deadline?</strong>{" "}
            <span className="ml-1">
              Call{" "}
              <a href={`tel:${SITE.phones.broward.tel}`} className="font-semibold text-amber-800 underline decoration-amber-800/40 underline-offset-4">
                {SITE.phones.broward.display}
              </a>{" "}
              now. An online appointment cannot protect a deadline.
            </span>
          </p>
        </div>
      </section>

      {/* ── The homeowner's question, and the tools that answer to it ───── */}
      <section className="section-navy relative overflow-hidden py-16 sm:py-20 lg:py-24" aria-labelledby="homeowner">
        <div className="survey-grid absolute inset-0" aria-hidden />
        <div className="container-site relative">
          <Eyebrow parts={["For homeowners", "Three free tools"]} />
          <h2 id="homeowner" className="display mt-5 max-w-4xl">
            Your home is changing hands. <em>Is your plan ready?</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            See what to ask, what it may cost and what happens next. Each tool runs in your browser and sends nothing to
            the firm.
          </p>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {[
              {
                href: "/tools/meeting-planner/",
                Icon: ListChecks,
                step: "01",
                title: "Build my meeting agenda",
                body: "A will, a trust or both? Keep the questions that fit and print one page for the call.",
                cta: "Open the planner",
              },
              {
                href: "/tools/home-layers/",
                Icon: Layers,
                step: "02",
                title: "See the home in four layers",
                body: "Deed, trust, recording and aftercare on a sample home. Each layer changes the question.",
                cta: "Open the property guide",
              },
              {
                href: "/pricing/#builder",
                Icon: BookOpen,
                step: "03",
                title: "Add up the fees",
                body: "Tick the documents you are thinking about and see the published fees, alone and as a package.",
                cta: "Open the scope builder",
              },
            ].map(({ href, Icon, step, title, body, cta }) => (
              <Link
                key={href}
                href={href}
                className="group flex flex-col rounded-4xl border border-white/15 bg-white/[0.04] p-7 no-underline transition-colors hover:border-gold-300/60 hover:bg-white/[0.07] sm:p-8"
              >
                <span className="flex items-center justify-between">
                  <span className="tile tile-dark !h-14 !w-14">
                    <Icon size={26} strokeWidth={1.5} aria-hidden />
                  </span>
                  <span aria-hidden className="font-serif text-[2.2rem] leading-none text-white/25">
                    {step}
                  </span>
                </span>
                <span className="mt-6 block font-serif text-[1.9rem] leading-tight text-white">{title}</span>
                <span className="mt-3 block flex-1 leading-relaxed text-white/75">{body}</span>
                <span className="mt-6 inline-flex items-center gap-2 font-semibold text-gold-300">
                  {cta}
                  <ArrowRight size={17} aria-hidden className="transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Fees you can explain ────────────────────────────────────────── */}
      <section className="bg-ivory-200/70 py-16 sm:py-20 lg:py-24" aria-labelledby="fees">
        <div className="container-site">
          <Eyebrow parts={["Fees", "From one register"]} />
          <h2 id="fees" className="display mt-5">
            Compare the <em>scope first.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Flat fees, published before you call. See what each one covers, then compare the numbers.
          </p>
          <div className="mt-10">
            <ScopeCompare />
          </div>
          <p className="mt-8">
            <Link href="/pricing/" className="link-quiet inline-flex items-center gap-2 text-[1.05rem]">
              See every published fee
              <ArrowRight size={17} aria-hidden />
            </Link>
          </p>
        </div>
      </section>

      {/* ── The first call ──────────────────────────────────────────────── */}
      <section className="page-warm py-16 sm:py-20 lg:py-24" aria-labelledby="first-call">
        <div className="container-site grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
          <div>
            <Eyebrow parts={["The first call", "Five facts"]} />
            <h2 id="first-call" className="display mt-5">
              Know what to <em>expect.</em>
            </h2>
            <ol className="mt-8">
              {firstCall.map((f) => (
                <li key={f.n} className="row items-start">
                  <span aria-hidden className="w-12 shrink-0 pt-0.5 font-serif text-[1.9rem] leading-none text-gold-600">
                    {f.n}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{f.title}</span>
                    <span className="row-sub">{f.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <aside className="panel-navy panel-pad self-start lg:sticky lg:top-32" aria-label="Book a call">
            <p className="eyebrow">Next step</p>
            <h3 className="mt-3 font-serif text-[2.8rem] leading-none sm:text-[3.3rem]">Talk it through.</h3>
            <p className="lede mt-5">
              Keep your questions with you. We only need contact details and an open time to arrange the call.
            </p>
            <Link href="/schedule/" className="btn-gold mt-8">
              Choose a time
              <ArrowRight size={17} aria-hidden />
            </Link>
            <p className="mt-8 text-white/75">
              Prefer the phone?{" "}
              <a href={`tel:${SITE.phones.broward.tel}`} className="ml-1 font-semibold text-white no-underline hover:text-gold-300">
                {SITE.phones.broward.display}
              </a>
            </p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Request a call in your language">
              {LANGUAGES.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/schedule/?lang=${l.id}`}
                    lang={l.id}
                    className="inline-flex rounded-full border border-white/20 px-4 py-2 text-sm text-white/90 no-underline transition-colors hover:border-white/60"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      {/* ── Who will answer ─────────────────────────────────────────────── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="people">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="overflow-hidden rounded-4xl shadow-card">
            <Photo
              name="family-4"
              alt="A couple reading a document together at a table by the water"
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div>
            <Eyebrow parts={["Attorneys", "Since 1980"]} />
            <h2 id="people" className="display mt-5">
              Know who will <em>answer.</em>
            </h2>
            <p className="lede mt-5">
              Your documents are prepared, reviewed and signed with a licensed Florida attorney at the Hallandale Beach
              office.
            </p>
            <ul className="mt-6">
              {team.map((m) => (
                <li key={m.initials} className="row">
                  <span aria-hidden className="tile !h-14 !w-14 !rounded-full font-serif text-[1.25rem] text-navy-900">
                    {m.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{m.name}</span>
                    <span className="row-sub">
                      {m.role}
                      {m.bar ? ` · ${m.bar}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/attorneys/" className="btn-ghost mt-7">
              Meet the team
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Two companies ───────────────────────────────────────────────── */}
      <section className="section-navy py-16 sm:py-20 lg:py-24" aria-labelledby="two-scopes">
        <div className="container-site">
          <Eyebrow parts={["Milestone Complete", "Your choice"]} />
          <h2 id="two-scopes" className="display mt-5">
            Two scopes. <em>Your choice.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Buying a home is a good moment to check your plan. The legal work and the closing are handled by two
            separate companies, and you decide whether to use one, the other or both.
          </p>
          <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-8">
            <div className="rounded-4xl border border-white/15 bg-white/[0.04] p-7 sm:p-9">
              <p className="eyebrow">01 · The law firm</p>
              <h3 className="mt-3 font-serif text-[2.1rem] leading-tight">Legal representation</h3>
              <p className="mt-3 text-white/75">A contract, a deed, estate documents or a plan to fund a trust.</p>
              <Link href="/schedule/" className="btn-gold mt-7">
                Talk with a lawyer
                <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
            <div className="rounded-4xl border border-white/15 bg-white/[0.04] p-7 sm:p-9">
              <p className="eyebrow">02 · {SITE.titleCompany}</p>
              <h3 className="mt-3 font-serif text-[2.1rem] leading-tight">Title and settlement</h3>
              <p className="mt-3 text-white/75">Title search, insurance, escrow and closing, on the title company&apos;s own site.</p>
              <a href={SITE.titleSite} rel="noopener" className="btn-gold-outline mt-7">
                Visit Title separately
                <ArrowUpRight size={17} aria-hidden />
              </a>
            </div>
          </div>
          <p className="mt-6 rounded-2xl border border-white/15 px-6 py-5 text-white/80">
            <strong className="font-semibold text-white">Want both?</strong> Separate engagements and your permission come
            first. Nothing is shared between the two companies without it.{" "}
            <Link href="/milestone-complete/" className="link-quiet ml-1">
              How the Milestone Complete works
            </Link>
          </p>
        </div>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": ["LegalService", "LocalBusiness"],
          "@id": `${SITE_URL}/#firm`,
          name: SITE.name,
          description:
            "Estate planning, wills, trusts and real estate law in South Florida since 1980. Milestone Title, Co. is a separate title and closing company founded by the firm's attorneys.",
          url: SITE_URL,
          image: `${SITE_URL}/og.jpg`,
          telephone: [SITE.phones.broward.tel, SITE.phones.miamiDade.tel],
          address: {
            "@type": "PostalAddress",
            streetAddress: SITE.street,
            addressLocality: SITE.city,
            addressRegion: SITE.region,
            postalCode: SITE.postal,
            addressCountry: "US",
          },
          geo: { "@type": "GeoCoordinates", latitude: 25.9812, longitude: -80.1484 },
          openingHoursSpecification: [
            {
              "@type": "OpeningHoursSpecification",
              dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
              opens: "09:00",
              closes: "17:00",
            },
          ],
          priceRange: "$$",
          areaServed: ["Broward County", "Miami-Dade County", "South Florida"],
          knowsLanguage: LANGUAGES.map((l) => l.id),
          foundingDate: "1980",
          knowsAbout: ["Estate planning", "Wills", "Revocable living trusts", "Real estate law", "Deeds"],
        }}
      />
    </>
  );
}
