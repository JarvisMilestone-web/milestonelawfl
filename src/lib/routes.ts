import { isReviewed } from "./language-pages";
import { REVIEWED_PAGE_LANGUAGES } from "./scheduler/config";

/**
 * Every public page, once. The sitemap, llms.txt and a test that walks the
 * app folder all read this list, so a new page cannot be forgotten in one of
 * them.
 */
/**
 * Pages that exist but are not for search engines: left out of the sitemap
 * and llms.txt and closed to crawlers. The staff desk is linked from nowhere,
 * and its other screens (intake review, approvals, insights and the marketing
 * model) only from the desk itself; the portal's sample matter is reached
 * only from the portal preview page.
 */
const ALWAYS_PRIVATE: readonly string[] = ["/desk/", "/desk/approvals/", "/desk/insights/", "/desk/intake/", "/desk/model/", "/portal/sample/"];

export interface PublicRoute {
  path: string;
  title: string;
  about: string;
  /** How much the page matters to a visitor arriving from a search engine. */
  priority: number;
}

const BASE_ROUTES: readonly PublicRoute[] = [
  { path: "/", title: "Home", about: "Wills, trusts and real estate law in Hallandale Beach, South Florida, since 1980.", priority: 1 },
  { path: "/schedule/", title: "Book a free 20-minute call", about: "Choose a time for a free phone call with an attorney. Booking creates no engagement.", priority: 0.9 },
  { path: "/pricing/", title: "Fees", about: "Every published flat fee, a scope comparison and a scope builder.", priority: 0.9 },
  { path: "/wills/", title: "Wills and estate planning", about: "A Florida will with power of attorney, healthcare surrogate, living will and HIPAA authorization.", priority: 0.8 },
  { path: "/trusts/", title: "Revocable living trusts", about: "What a revocable living trust does and does not do, and how it is funded.", priority: 0.8 },
  { path: "/real-estate-law/", title: "Real estate law", about: "Contracts, closings and deeds in Broward and Miami-Dade.", priority: 0.8 },
  { path: "/new-home/", title: "After buying a home", about: "You got the keys; now check the deed. Questions to bring to an attorney about the deed, its recording and a will or trust you already have.", priority: 0.7 },
  { path: "/attorneys/", title: "Attorneys", about: "The firm's attorneys and staff, with Florida Bar numbers.", priority: 0.7 },
  { path: "/milestone-complete/", title: "The Milestone Complete", about: "An estate plan from the law firm and a closing at Milestone Title, engaged separately.", priority: 0.7 },
  { path: "/title-company/", title: "Milestone Title, a separate company", about: "What the title company does and how it differs from the law firm.", priority: 0.6 },
  { path: "/tools/", title: "Tools", about: "Free preparation tools that run in the browser.", priority: 0.6 },
  { path: "/tools/whats-changing/", title: "What's changing?", about: "Start from a life event: buying a home, reviewing a trust or planning for family. Questions to bring, what to have ready and the fees that usually come up.", priority: 0.7 },
  { path: "/tools/meeting-planner/", title: "Meeting planner", about: "Build the questions to bring to a first call: a will, a trust or both?", priority: 0.7 },
  { path: "/tools/home-layers/", title: "The home in four layers", about: "A sample home in four layers: deed, trust, recording and aftercare.", priority: 0.7 },
  { path: "/tools/deed-recorded/", title: "Has the deed been recorded?", about: "A sample file worked from a signed deed to a recording an attorney has checked, with what a separate title company can and cannot send.", priority: 0.6 },
  { path: "/tools/what-to-bring/", title: "What to have ready", about: "A preparation list for a first call or a signing day: a will, a living trust, a deed, or a purchase or sale.", priority: 0.7 },
  { path: "/portal/", title: "Client portal preview", about: "A preview of the client portal on a sample matter with fictional people. Nothing is saved or sent.", priority: 0.5 },
  { path: "/faq/", title: "Common questions", about: "General answers about the first call, wills, trusts, deeds and closings.", priority: 0.7 },
  { path: "/realtor-plan/", title: "Realtor legal plan", about: "A legal service plan for South Florida real estate professionals.", priority: 0.5 },
  { path: "/contact/", title: "Contact and directions", about: "Phone numbers, office hours, address and a callback request.", priority: 0.6 },
  { path: "/accessibility-statement/", title: "Accessibility statement", about: "How this website is built to be usable by everyone, and how to report a problem.", priority: 0.3 },
  { path: "/privacy/", title: "Privacy policy", about: "What the website collects when you book a call or ask for a callback.", priority: 0.3 },
  { path: "/terms/", title: "Terms of use", about: "Attorney advertising, no attorney-client relationship, limits of the information.", priority: 0.3 },
];

/**
 * The Russian and Ukrainian summary pages. Each is private while it is a draft
 * and public once the firm has approved it (see REVIEWED_PAGE_LANGUAGES), so
 * approving a language moves its page from one list to the other by itself.
 */
const LANGUAGE_ROUTES: readonly (PublicRoute & { lang: string })[] = [
  { lang: "ru", path: "/ru/", title: "По-русски", about: "The firm's services, published fees and first call, in Russian.", priority: 0.6 },
  { lang: "uk", path: "/uk/", title: "Українською", about: "The firm's services, published fees and first call, in Ukrainian.", priority: 0.6 },
];

export function routesFor(reviewed: readonly string[]): { publicRoutes: PublicRoute[]; privateRoutes: string[] } {
  const approved = LANGUAGE_ROUTES.filter((r) => isReviewed(r.lang, reviewed));
  const drafts = LANGUAGE_ROUTES.filter((r) => !isReviewed(r.lang, reviewed));
  return {
    publicRoutes: [...BASE_ROUTES, ...approved.map((r) => ({ path: r.path, title: r.title, about: r.about, priority: r.priority }))],
    privateRoutes: [...ALWAYS_PRIVATE, ...drafts.map((r) => r.path)],
  };
}

const current = routesFor(REVIEWED_PAGE_LANGUAGES);
export const PUBLIC_ROUTES: readonly PublicRoute[] = current.publicRoutes;
export const PRIVATE_ROUTES: readonly string[] = current.privateRoutes;
