import { FIRM, OFFERED_LANGUAGES } from "./scheduler/config";

/**
 * The facts every page repeats: who the firm is, where it is and how to reach
 * it. Pages read them from here so a phone number or an hour is typed once.
 */

/** Where this build is served. A preview on vercel.app is not the firm's domain. */
function resolveUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "https://milestonelawfl.com";
}

export const SITE_URL = resolveUrl();

/** Search engines index the firm's own domain only, never a vercel.app copy. */
export const INDEXABLE = !/\.vercel\.app$/i.test(new URL(SITE_URL).hostname);

export const SITE = {
  name: FIRM.name,
  shortName: FIRM.shortName,
  since: 1980,
  street: "100 North Federal Highway, Suite 200",
  city: "Hallandale Beach",
  region: "FL",
  postal: "33009",
  phones: {
    broward: { display: FIRM.phones.broward, tel: "+19544544522", area: "Broward" },
    miamiDade: { display: FIRM.phones.miamiDade, tel: "+13056822324", area: "Miami-Dade" },
  },
  hours: "Mon–Fri 9 am – 5 pm",
  hoursLong: "Monday to Friday, 9 am to 5 pm Eastern",
  titleSite: "https://milestonetitlefl.com",
  titleCompany: "Milestone Title, Co.",
} as const;

const LANGUAGE_NAMES: Record<string, { label: string; english: string }> = {
  en: { label: "English", english: "English" },
  ru: { label: "Русский", english: "Russian" },
  uk: { label: "Українська", english: "Ukrainian" },
};

/** The languages spoken at the firm, in the order the site shows them. */
export const LANGUAGES = OFFERED_LANGUAGES.filter((id) => id in LANGUAGE_NAMES).map((id) => ({ id, ...LANGUAGE_NAMES[id] }));

/** "English, Russian and Ukrainian" */
export const LANGUAGES_SENTENCE = LANGUAGES.map((l) => l.english)
  .join(", ")
  .replace(/, ([^,]*)$/, " and $1");

export interface NavLink {
  href: string;
  title: string;
  sub?: string;
  external?: boolean;
}
export interface NavGroup {
  label: string;
  href?: string;
  items?: NavLink[];
}

export const NAV: NavGroup[] = [
  { label: "Attorneys", href: "/attorneys/" },
  {
    label: "Estate planning",
    items: [
      { href: "/wills/", title: "Wills", sub: "Guardians, gifts and a signing appointment" },
      { href: "/trusts/", title: "Trusts", sub: "Terms, ownership and funding" },
      { href: "/tools/meeting-planner/", title: "A will, a trust or both?", sub: "Build the questions for your call" },
      { href: "/milestone-complete/", title: "The Milestone Complete", sub: "A closing and a plan, engaged separately" },
      { href: "/faq/", title: "Common questions", sub: "Plain answers before you call" },
    ],
  },
  {
    label: "Real estate",
    items: [
      { href: "/real-estate-law/", title: "Real estate law", sub: "Contracts, closings and deeds" },
      { href: "/new-home/", title: "Just bought a home?", sub: "You got the keys. Now check the deed." },
      { href: "/tools/home-layers/", title: "The home in four layers", sub: "Does your home fit your plan?" },
      { href: "/title-company/", title: "Milestone Title", sub: "Title and settlement, a separate company" },
      { href: "/realtor-plan/", title: "Realtor legal plan", sub: "For agents and brokers" },
      {
        href: `${SITE.titleSite}/closing-cost-calculator`,
        title: "Closing cost calculator",
        sub: "A Milestone Title tool, on its own site",
        external: true,
      },
    ],
  },
  { label: "Fees", href: "/pricing/" },
  {
    label: "Tools",
    items: [
      { href: "/tools/whats-changing/", title: "What's changing?", sub: "Start from a new home, a trust or your family" },
      { href: "/tools/meeting-planner/", title: "Meeting planner", sub: "A will, a trust or both? Build your agenda" },
      { href: "/tools/home-layers/", title: "The home in four layers", sub: "Deed, trust, recording and aftercare" },
      { href: "/tools/deed-recorded/", title: "Has the deed been recorded?", sub: "A sample file, from signing to proof" },
      { href: "/tools/what-to-bring/", title: "What to have ready", sub: "A list for the first call and for signing day" },
      { href: "/pricing/#builder", title: "Scope builder", sub: "Add up published fees for your own list" },
      { href: "/tools/", title: "All tools", sub: "Everything runs in your browser" },
    ],
  },
  { label: "Portal", href: "/portal/" },
];
