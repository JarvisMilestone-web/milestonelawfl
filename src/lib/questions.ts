import { figure } from "./fees";
import { LANGUAGES_SENTENCE, SITE } from "./site";

/**
 * The firm's approved answers to common questions.
 *
 * One list feeds the Common questions page, the search box and the question
 * library. Each answer is general information: it explains a term or how the
 * firm works, points to the page it comes from, and stops short of telling a
 * reader what to do in their own situation.
 */

export type QuestionTopic = "first-call" | "wills-trusts" | "property";

export interface Question {
  id: string;
  topic: QuestionTopic;
  q: string;
  a: string;
  /** The page this answer is drawn from. */
  source: { href: string; label: string };
}

export const QUESTION_TOPICS: Record<QuestionTopic, { title: string; blurb: string }> = {
  "first-call": { title: "The first call and how we work", blurb: "What booking a call does, and does not, mean." },
  "wills-trusts": { title: "Wills and trusts", blurb: "The documents and how they fit together." },
  property: { title: "Homes, deeds and closings", blurb: "Ownership, recording and the title company." },
};

export const QUESTION_TOPIC_ORDER: readonly QuestionTopic[] = ["first-call", "wills-trusts", "property"];

export const QUESTIONS: readonly Question[] = [
  {
    id: "first-call-free",
    topic: "first-call",
    q: "Is the first call really free?",
    a: "Yes. The first call is 20 minutes by phone, it is free and you are under no obligation afterwards. An attorney calls the number you give at the time you choose.",
    source: { href: "/schedule/", label: "Book a free call" },
  },
  {
    id: "no-engagement",
    topic: "first-call",
    q: "Does booking a call make you my lawyer?",
    a: "No. Booking a call, or having it, does not create an attorney-client relationship. The firm represents you only after a written agreement. Until then, please do not send confidential details or documents.",
    source: { href: "/schedule/", label: "Book a free call" },
  },
  {
    id: "deadline",
    topic: "first-call",
    q: "I have a deadline this week. Should I book online?",
    a: `No. Call ${SITE.phones.broward.display} now. An online appointment does not preserve your rights or extend a deadline.`,
    source: { href: "/contact/", label: "Contact and directions" },
  },
  {
    id: "cost",
    topic: "first-call",
    q: "How much does estate planning cost?",
    a: `The firm publishes flat fees. A will on its own is ${figure("will")}, a full estate plan for one person is ${figure("estate-plan")} and a trust package for one person is ${figure("trust-package")}. Every figure is on the Fees page, and your own fee is written down before work begins.`,
    source: { href: "/pricing/", label: "Fees" },
  },
  {
    id: "languages",
    topic: "first-call",
    q: "Which languages do you work in?",
    a: `${LANGUAGES_SENTENCE}. Tell us your preference when you book and we confirm who is available for your call. Legal advice always comes from an attorney.`,
    source: { href: "/attorneys/", label: "Attorneys" },
  },
  {
    id: "area",
    topic: "first-call",
    q: "Where are you, and whom do you serve?",
    a: `The office is at ${SITE.street}, ${SITE.city}. The firm serves clients across Broward and Miami-Dade counties and prepares estate plans for people throughout Florida.`,
    source: { href: "/contact/", label: "Contact and directions" },
  },
  {
    id: "timing",
    topic: "first-call",
    q: "How long does an estate plan take?",
    a: "Most plans are ready to sign two to four weeks after the first meeting, and a single will can be sooner. Timing depends on your decisions and on how quickly information comes back.",
    source: { href: "/wills/", label: "Wills" },
  },
  {
    id: "will-or-trust",
    topic: "wills-trusts",
    q: "What is the difference between a will and a trust?",
    a: "A will says who receives your property and who is in charge, and it is carried out through the probate court. A revocable living trust holds property during your life under instructions that continue afterwards; property properly titled in the trust generally passes without probate. Many plans use both. Which fits depends on what you own and what you want, and that is a question for your attorney.",
    source: { href: "/trusts/", label: "Trusts" },
  },
  {
    id: "trust-and-will",
    topic: "wills-trusts",
    q: "If I have a trust, do I still need a will?",
    a: "Usually, yes. A trust package comes with a pour-over will, which deals with anything left outside the trust and can name a guardian for minor children.",
    source: { href: "/trusts/", label: "Trusts" },
  },
  {
    id: "full-plan",
    topic: "wills-trusts",
    q: "What does a full estate plan include?",
    a: "A last will, a durable power of attorney, a healthcare surrogate designation, a living will and a HIPAA authorization, signed at one appointment. A trust is added when you and your attorney decide it fits.",
    source: { href: "/wills/", label: "Wills" },
  },
  {
    id: "trust-limits",
    topic: "wills-trusts",
    q: "Does a living trust protect assets from creditors or reduce taxes?",
    a: "A revocable living trust does not shield assets from your own creditors and is not a tax strategy. Ask the attorney what applies to your situation.",
    source: { href: "/trusts/", label: "Trusts" },
  },
  {
    id: "signing",
    topic: "wills-trusts",
    q: "How is a will signed in Florida?",
    a: `In front of two witnesses. A notarized affidavit signed at the same sitting lets a court accept the will later without calling them. The firm holds the signing at its ${SITE.city} office and arranges the witnesses and the notary.`,
    source: { href: "/wills/", label: "Wills" },
  },
  {
    id: "lady-bird",
    topic: "property",
    q: "What is a Lady Bird deed?",
    a: "An enhanced life estate deed. You keep control of the property during your life, including the right to sell or mortgage it, and you name who receives it at your death. Whether it suits you depends on your situation, so review it with an attorney first.",
    source: { href: "/real-estate-law/#deeds", label: "Deeds and transfers" },
  },
  {
    id: "sign-vs-record",
    topic: "property",
    q: "What is the difference between signing a deed and recording it?",
    a: "They are separate events. A deed is signed, witnessed and notarized; it is then recorded in the county's public record, which gives notice to everyone else. Ask which record will confirm your change, and keep a copy of it.",
    source: { href: "/real-estate-law/#deeds", label: "Deeds and transfers" },
  },
  {
    id: "need-attorney",
    topic: "property",
    q: "Do I need an attorney to buy or sell a home in Florida?",
    a: "Florida does not require one for a closing. Many buyers and sellers hire an attorney to review the contract, explain its deadlines and represent them if a problem appears. A title company conducts the closing but does not represent either side.",
    source: { href: "/real-estate-law/", label: "Real estate law" },
  },
  {
    id: "title-separate",
    topic: "property",
    q: "Is Milestone Title part of the law firm?",
    a: `No. ${SITE.titleCompany} is a separate company, founded by the firm's attorneys in 2002. It provides title searches, title insurance, escrow and closings. The law firm provides legal services. You may use either one alone, and you may choose any title company.`,
    source: { href: "/title-company/", label: "Milestone Title" },
  },
];

export function questionsIn(topic: QuestionTopic): Question[] {
  return QUESTIONS.filter((x) => x.topic === topic);
}
