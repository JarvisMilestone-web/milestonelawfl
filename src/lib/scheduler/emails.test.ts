import { describe, expect, it } from "vitest";
import { calendarFile, emailLanguage, renderNotice, variantOf } from "./emails";
import type { NoticeInput } from "./emails";
import { localToUtc } from "./time";
import type { Language } from "./types";

const NY = "America/New_York";
const START = localToUtc(2027, 1, 12, 10, 30, NY);
const QUEUED = localToUtc(2027, 1, 11, 8, 0, NY);

const base: NoticeInput = {
  kind: "confirmation",
  version: 1,
  ref: "MM-1042",
  start: START,
  durationMin: 20,
  firstName: "Alex",
  language: "en",
  manageUrl: "https://example.test/schedule/#manage=MM-1042.123.abc",
  scheduleUrl: "https://example.test/schedule/",
  now: QUEUED,
};

const ALL: readonly Language[] = ["en", "es", "ru", "uk"];

describe("booking emails", () => {
  it("picks the message from the job kind and the booking version", () => {
    expect(variantOf("confirmation", 1)).toBe("confirmed");
    expect(variantOf("confirmation", 3)).toBe("moved");
    expect(variantOf("reminder-day-before", 2)).toBe("day-before");
    expect(variantOf("reminder-same-day", 1)).toBe("same-day");
    expect(variantOf("cancellation", 2)).toBe("cancelled");
  });

  it("writes a confirmation with the time in office time, the reference and a way to change it", () => {
    const mail = renderNotice(base);
    expect(mail.subject).toBe("Your call is confirmed for Tue, Jan 12 at 10:30 AM ET");
    expect(mail.text).toContain("Hello Alex,");
    expect(mail.text).toContain("When: Tuesday, January 12, 2027, 10:30 AM (Eastern Time)");
    expect(mail.text).toContain("Reference: MM-1042");
    expect(mail.text).toContain(base.manageUrl);
    expect(mail.text).toContain("does not create an attorney-client relationship");
    expect(mail.html).toContain('href="https://example.test/schedule/#manage=MM-1042.123.abc"');
    expect(mail.html).toContain("Change or cancel my call");
    expect(mail.ics).not.toBeNull();
  });

  it("says a later version was moved, and keeps the reference", () => {
    const mail = renderNotice({ ...base, version: 2 });
    expect(mail.variant).toBe("moved");
    expect(mail.subject).toBe("Your call has been moved to Tue, Jan 12 at 10:30 AM ET");
    expect(mail.text).toContain("your reference is the same");
    expect(mail.ics).toContain("SEQUENCE:1");
  });

  it("writes reminders without a calendar file", () => {
    const dayBefore = renderNotice({ ...base, kind: "reminder-day-before" });
    expect(dayBefore.subject).toBe("Reminder: your call is on Tue, Jan 12 at 10:30 AM ET");
    expect(dayBefore.ics).toBeNull();
    const sameDay = renderNotice({ ...base, kind: "reminder-same-day" });
    expect(sameDay.subject).toBe("Today at 10:30 AM ET: your call with Muroff, Milestone & Milestone");
    expect(sameDay.text).not.toContain("have these in mind");
    expect(sameDay.text).toContain(base.manageUrl);
  });

  it("writes a cancellation that offers a new time and no way to manage the old one", () => {
    const mail = renderNotice({ ...base, kind: "cancellation", version: 2 });
    expect(mail.subject).toBe("Your call on Tue, Jan 12 has been cancelled");
    expect(mail.text).toContain("Cancelled time: Tuesday, January 12, 2027, 10:30 AM (Eastern Time)");
    expect(mail.text).toContain("No reminders will be sent.");
    expect(mail.text).toContain("https://example.test/schedule/");
    expect(mail.text).not.toContain("#manage=");
    expect(mail.text).not.toContain("An attorney will call you");
    expect(mail.html).toContain("text-decoration:line-through");
    expect(mail.ics).toBeNull();
  });

  it("gives the phone numbers alone when the site has no public address", () => {
    const mail = renderNotice({ ...base, manageUrl: null, scheduleUrl: null });
    expect(mail.text).toContain("Call 954.454.4522 (Broward) or 305.682.2324 (Miami-Dade).");
    expect(mail.text).not.toContain("http");
    expect(mail.html).not.toContain("<a ");
  });

  it("escapes whatever a visitor typed as their name", () => {
    const mail = renderNotice({ ...base, firstName: `<img src=x onerror="alert(1)"> & Co` });
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Co");
  });

  it("uses English until a language has been reviewed, then the language asked for", () => {
    expect(emailLanguage("es")).toBe("en");
    expect(renderNotice({ ...base, language: "es" }).subject).toMatch(/^Your call is confirmed/);
    const spanish = renderNotice({ ...base, language: "es" }, ["en", "es"]);
    expect(spanish.language).toBe("es");
    expect(spanish.subject).toMatch(/^Su llamada está confirmada: /);
    expect(spanish.html).toContain('<html lang="es">');
  });

  it("renders every message in every language with the reference, the time and the disclaimer", () => {
    for (const language of ALL) {
      for (const kind of ["confirmation", "reminder-day-before", "reminder-same-day", "cancellation"] as const) {
        for (const version of [1, 2]) {
          const mail = renderNotice({ ...base, language, kind, version }, ALL);
          expect(mail.language).toBe(language);
          expect(mail.subject.length).toBeGreaterThan(10);
          expect(mail.text).toContain("MM-1042");
          expect(mail.text).toContain("Muroff, Milestone & Milestone, P.A.");
          expect(mail.html).toContain("MM-1042");
          // No stray non-breaking spaces from the date formatter.
          expect(mail.subject + mail.text).not.toMatch(/[\u202f\u00a0]/);
        }
      }
    }
  });

  it("is the same email every time for the same job", () => {
    expect(renderNotice(base)).toEqual(renderNotice({ ...base }));
  });
});

describe("calendar file", () => {
  const file = calendarFile({
    ref: "MM-1042",
    version: 1,
    start: START,
    durationMin: 20,
    title: "Phone call with Muroff, Milestone & Milestone",
    description: "An attorney will call you; keep your questions nearby.\nReference: MM-1042.",
    now: QUEUED,
  });

  it("describes one event in UTC with a stable identity", () => {
    expect(file.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(file).toContain("UID:MM-1042@milestonelawfl.com\r\n");
    expect(file).toContain("SEQUENCE:0\r\n");
    expect(file).toContain("DTSTAMP:20270111T130000Z\r\n");
    expect(file).toContain("DTSTART:20270112T153000Z\r\n");
    expect(file).toContain("DTEND:20270112T155000Z\r\n");
  });

  it("escapes text and folds long lines without splitting a character", () => {
    const unfolded = file.replace(/\r\n /g, "");
    expect(unfolded).toContain("SUMMARY:Phone call with Muroff\\, Milestone & Milestone\r\n");
    expect(unfolded).toContain("DESCRIPTION:An attorney will call you\\; keep your questions nearby.\\nReference: MM-1042.\r\n");
    const cyrillic = renderNotice({ ...base, language: "ru" }, ALL).ics!;
    for (const line of (file + cyrillic).split("\r\n")) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    }
    // Unfolding gives back whole characters, not broken halves.
    expect(cyrillic.replace(/\r\n /g, "")).toContain("SUMMARY:Телефонный звонок с Muroff\\, Milestone & Milestone");
    expect(cyrillic).not.toContain("\uFFFD");
  });

  it("leaves the manage link out", () => {
    expect(renderNotice(base).ics).not.toContain("manage");
    expect(renderNotice(base).ics).not.toContain("http");
  });
});
