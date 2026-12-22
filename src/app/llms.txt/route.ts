import { FEE_GROUP_ORDER, FEE_GROUPS, feesIn, price, priceNote } from "@/lib/fees";
import { QUESTIONS } from "@/lib/questions";
import { PUBLIC_ROUTES } from "@/lib/routes";
import { LANGUAGES_SENTENCE, SITE, SITE_URL } from "@/lib/site";

/**
 * /llms.txt: the site in plain text for AI assistants and other readers.
 * It is written from the same register, question list and route list the
 * pages use, so what an assistant quotes matches what a visitor sees.
 */
export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [
    `# ${SITE.name}`,
    "",
    `> Attorneys at law in ${SITE.city}, Florida, since ${SITE.since}: wills, trusts, estate planning and real estate law. Published flat fees and a free 20-minute first call with an attorney.`,
    "",
    "## Reach the firm",
    `- Address: ${SITE.street}, ${SITE.city}, ${SITE.region} ${SITE.postal}`,
    `- Phone: ${SITE.phones.broward.display} (${SITE.phones.broward.area}), ${SITE.phones.miamiDade.display} (${SITE.phones.miamiDade.area})`,
    `- Office hours: ${SITE.hoursLong}`,
    `- Languages: ${LANGUAGES_SENTENCE}`,
    `- Book a free call: ${SITE_URL}/schedule/`,
    "",
    "## Important limits",
    "- This is attorney advertising and general information, not legal advice for any person's situation.",
    "- Reading the site, booking a call or asking for a callback does not create an attorney-client relationship.",
    "- An online appointment cannot protect a legal deadline. Someone facing one should phone the office.",
    `- ${SITE.name} and ${SITE.titleCompany} are separate companies. The law firm provides legal services; the title company provides title and settlement services at ${SITE.titleSite}. A client may choose any title company.`,
    "",
    "## Published flat fees (US dollars)",
  ];

  for (const group of FEE_GROUP_ORDER) {
    lines.push("", `### ${FEE_GROUPS[group].title}`);
    for (const f of feesIn(group)) {
      const note = priceNote(f);
      lines.push(`- ${f.name}${f.line ? ` (${f.line.toLowerCase()})` : ""}: ${price(f)}${note ? `; ${note}` : ""}${f.includes ? `. Includes: ${f.includes.join("; ")}` : ""}`);
    }
  }
  lines.push("", "Recording charges and state tax on deeds are paid to the county and the state and are separate. A client's own fee is set out in a written agreement before work begins.");

  lines.push("", "## Pages");
  for (const r of PUBLIC_ROUTES) lines.push(`- [${r.title}](${SITE_URL}${r.path}): ${r.about}`);

  lines.push("", "## Common questions");
  for (const x of QUESTIONS) lines.push("", `### ${x.q}`, x.a);

  return new Response(`${lines.join("\n")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
