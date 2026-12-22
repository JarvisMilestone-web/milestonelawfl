import { FIRM, OFFICE, REVIEWED_EMAIL_LANGUAGES } from "./config";
import type { JobKind } from "./ledger";
import type { Language } from "./types";

/**
 * The emails a booking sends: confirmed, moved, two reminders and cancelled.
 *
 * Privacy rules these templates keep:
 *  - A subject line shows on a lock screen, so it carries a time and nothing
 *    about why the person is calling a law firm. The topic they chose is never
 *    written into an email at all.
 *  - The body repeats no phone number or email address back to the reader.
 *  - There are no images and no tracking links.
 *
 * Every template is a pure function of its input, so the same job always
 * renders the same email. English is the reviewed copy. The other three
 * languages are DRAFTS and stay switched off until the firm approves them
 * (REVIEWED_EMAIL_LANGUAGES in config.ts).
 */

export type Variant = "confirmed" | "moved" | "day-before" | "same-day" | "cancelled";

export interface NoticeInput {
  kind: JobKind;
  /** The booking version the notice was queued for. A confirmation above 1 means the call was moved. */
  version: number;
  ref: string;
  start: number;
  durationMin: number;
  firstName: string;
  language: Language;
  /** Opens the booking so it can be moved or cancelled. Null when the site has no public address set. */
  manageUrl: string | null;
  /** The scheduling page, offered after a cancellation. */
  scheduleUrl: string | null;
  /** When the notice is rendered; stamps the calendar file. */
  now: number;
}

export interface Notice {
  variant: Variant;
  language: Language;
  subject: string;
  text: string;
  html: string;
  /** A calendar file for a confirmed or moved call. */
  ics: string | null;
}

interface Copy {
  locale: string;
  zone: string;
  hello: (name: string) => string;
  subject: Record<Variant, (day: string, time: string) => string>;
  lead: Record<Variant, (minutes: number) => string>;
  when: string;
  cancelledWhen: string;
  reference: string;
  willCall: string;
  prepareTitle: string;
  prepare: readonly [string, string, string];
  manage: string;
  manageButton: string;
  orCall: (broward: string, miamiDade: string) => string;
  call: (broward: string, miamiDade: string) => string;
  bookAgain: string;
  bookAgainButton: string;
  disclaimer: string;
  calendarTitle: string;
}

const F = FIRM.shortName;

const COPY: Record<Language, Copy> = {
  en: {
    locale: "en-US",
    zone: "Eastern Time",
    hello: (name) => `Hello ${name},`,
    subject: {
      confirmed: (day, time) => `Your call is confirmed for ${day} at ${time} ET`,
      moved: (day, time) => `Your call has been moved to ${day} at ${time} ET`,
      "day-before": (day, time) => `Reminder: your call is on ${day} at ${time} ET`,
      "same-day": (_day, time) => `Today at ${time} ET: your call with ${F}`,
      cancelled: (day) => `Your call on ${day} has been cancelled`,
    },
    lead: {
      confirmed: (m) => `Your free ${m}-minute phone call with ${F} is confirmed.`,
      moved: () => `Your phone call with ${F} has been moved. Your new time is below, and your reference is the same.`,
      "day-before": () => `This is a reminder of your phone call with ${F}.`,
      "same-day": () => `Your phone call with ${F} is today.`,
      cancelled: () => `Your phone call with ${F} has been cancelled. No reminders will be sent.`,
    },
    when: "When",
    cancelledWhen: "Cancelled time",
    reference: "Reference",
    willCall: "An attorney will call you at the phone number you gave us.",
    prepareTitle: "To make the most of the call, have these in mind:",
    prepare: [
      "What decision would you like help with?",
      "Do you already have a will, a trust or a contract in hand?",
      "Is there a date the lawyer should know about?",
    ],
    manage: "Need a different time, or need to cancel?",
    manageButton: "Change or cancel my call",
    orCall: (b, m) => `Or call ${b} (Broward) or ${m} (Miami-Dade).`,
    call: (b, m) => `Call ${b} (Broward) or ${m} (Miami-Dade).`,
    bookAgain: "If you would like a new time, you can book again:",
    bookAgainButton: "Choose a new time",
    disclaimer:
      "Scheduling a call does not create an attorney-client relationship. Please do not send confidential information by email.",
    calendarTitle: `Phone call with ${F}`,
  },
  // DRAFT: awaiting review by a fluent reader at the firm.
  es: {
    locale: "es-US",
    zone: "hora del Este",
    hello: (name) => `Hola ${name}:`,
    subject: {
      confirmed: (day, time) => `Su llamada está confirmada: ${day}, ${time} (hora del Este)`,
      moved: (day, time) => `Su llamada se cambió a: ${day}, ${time} (hora del Este)`,
      "day-before": (day, time) => `Recordatorio: su llamada es el ${day} a las ${time} (hora del Este)`,
      "same-day": (_day, time) => `Hoy a las ${time} (hora del Este): su llamada con ${F}`,
      cancelled: (day) => `Su llamada del ${day} fue cancelada`,
    },
    lead: {
      confirmed: (m) => `Su llamada telefónica gratuita de ${m} minutos con ${F} está confirmada.`,
      moved: () => `Su llamada telefónica con ${F} cambió de horario. La nueva hora aparece abajo y su referencia es la misma.`,
      "day-before": () => `Le recordamos su llamada telefónica con ${F}.`,
      "same-day": () => `Su llamada telefónica con ${F} es hoy.`,
      cancelled: () => `Su llamada telefónica con ${F} fue cancelada. No se enviarán recordatorios.`,
    },
    when: "Cuándo",
    cancelledWhen: "Hora cancelada",
    reference: "Referencia",
    willCall: "Un abogado le llamará al número de teléfono que nos dio.",
    prepareTitle: "Para aprovechar la llamada, tenga presente:",
    prepare: [
      "¿Con qué decisión le gustaría recibir ayuda?",
      "¿Ya tiene un testamento, un fideicomiso o un contrato?",
      "¿Hay alguna fecha que el abogado deba conocer?",
    ],
    manage: "¿Necesita otra hora o desea cancelar?",
    manageButton: "Cambiar o cancelar mi llamada",
    orCall: (b, m) => `O llame al ${b} (Broward) o al ${m} (Miami-Dade).`,
    call: (b, m) => `Llame al ${b} (Broward) o al ${m} (Miami-Dade).`,
    bookAgain: "Si desea una nueva hora, puede reservar otra vez:",
    bookAgainButton: "Elegir una nueva hora",
    disclaimer:
      "Programar una llamada no crea una relación abogado-cliente. Por favor, no envíe información confidencial por correo electrónico.",
    calendarTitle: `Llamada telefónica con ${F}`,
  },
  // DRAFT: awaiting review by a fluent reader at the firm.
  ru: {
    locale: "ru",
    zone: "по восточному времени США",
    hello: (name) => `Здравствуйте, ${name}!`,
    subject: {
      confirmed: (day, time) => `Ваш звонок подтверждён: ${day}, ${time} (восточное время США)`,
      moved: (day, time) => `Ваш звонок перенесён: ${day}, ${time} (восточное время США)`,
      "day-before": (day, time) => `Напоминание: ваш звонок ${day} в ${time} (восточное время США)`,
      "same-day": (_day, time) => `Сегодня в ${time} (восточное время США): ваш звонок с ${F}`,
      cancelled: (day) => `Ваш звонок ${day} отменён`,
    },
    lead: {
      confirmed: (m) => `Ваш бесплатный телефонный звонок с ${F} (${m} минут) подтверждён.`,
      moved: () => `Время вашего телефонного звонка с ${F} изменено. Новое время указано ниже, номер записи остался прежним.`,
      "day-before": () => `Напоминаем о вашем телефонном звонке с ${F}.`,
      "same-day": () => `Ваш телефонный звонок с ${F} состоится сегодня.`,
      cancelled: () => `Ваш телефонный звонок с ${F} отменён. Напоминания отправляться не будут.`,
    },
    when: "Когда",
    cancelledWhen: "Отменённое время",
    reference: "Номер записи",
    willCall: "Адвокат позвонит вам по номеру телефона, который вы указали.",
    prepareTitle: "Чтобы разговор был полезным, подумайте заранее:",
    prepare: [
      "С каким решением вам нужна помощь?",
      "Есть ли у вас уже завещание, траст или договор?",
      "Есть ли дата, о которой адвокату нужно знать?",
    ],
    manage: "Нужно другое время или хотите отменить звонок?",
    manageButton: "Изменить или отменить звонок",
    orCall: (b, m) => `Или позвоните: ${b} (Broward) или ${m} (Miami-Dade).`,
    call: (b, m) => `Позвоните: ${b} (Broward) или ${m} (Miami-Dade).`,
    bookAgain: "Если вы хотите выбрать новое время, запишитесь снова:",
    bookAgainButton: "Выбрать новое время",
    disclaimer:
      "Запись на звонок не создаёт отношений между адвокатом и клиентом. Пожалуйста, не отправляйте конфиденциальную информацию по электронной почте.",
    calendarTitle: `Телефонный звонок с ${F}`,
  },
  // DRAFT: awaiting review by a fluent reader at the firm.
  uk: {
    locale: "uk",
    zone: "за східним часом США",
    hello: (name) => `Вітаємо, ${name}!`,
    subject: {
      confirmed: (day, time) => `Ваш дзвінок підтверджено: ${day}, ${time} (східний час США)`,
      moved: (day, time) => `Ваш дзвінок перенесено: ${day}, ${time} (східний час США)`,
      "day-before": (day, time) => `Нагадування: ваш дзвінок ${day} о ${time} (східний час США)`,
      "same-day": (_day, time) => `Сьогодні о ${time} (східний час США): ваш дзвінок із ${F}`,
      cancelled: (day) => `Ваш дзвінок ${day} скасовано`,
    },
    lead: {
      confirmed: (m) => `Ваш безкоштовний телефонний дзвінок із ${F} (${m} хвилин) підтверджено.`,
      moved: () => `Час вашого телефонного дзвінка з ${F} змінено. Новий час зазначено нижче, номер запису залишився той самий.`,
      "day-before": () => `Нагадуємо про ваш телефонний дзвінок із ${F}.`,
      "same-day": () => `Ваш телефонний дзвінок із ${F} відбудеться сьогодні.`,
      cancelled: () => `Ваш телефонний дзвінок із ${F} скасовано. Нагадування не надсилатимуться.`,
    },
    when: "Коли",
    cancelledWhen: "Скасований час",
    reference: "Номер запису",
    willCall: "Адвокат зателефонує вам за номером телефону, який ви вказали.",
    prepareTitle: "Щоб розмова була корисною, подумайте заздалегідь:",
    prepare: [
      "З яким рішенням вам потрібна допомога?",
      "Чи маєте ви вже заповіт, траст або договір?",
      "Чи є дата, про яку адвокатові слід знати?",
    ],
    manage: "Потрібен інший час або хочете скасувати дзвінок?",
    manageButton: "Змінити або скасувати дзвінок",
    orCall: (b, m) => `Або зателефонуйте: ${b} (Broward) чи ${m} (Miami-Dade).`,
    call: (b, m) => `Зателефонуйте: ${b} (Broward) чи ${m} (Miami-Dade).`,
    bookAgain: "Якщо хочете обрати новий час, запишіться знову:",
    bookAgainButton: "Обрати новий час",
    disclaimer:
      "Запис на дзвінок не створює відносин між адвокатом і клієнтом. Будь ласка, не надсилайте конфіденційну інформацію електронною поштою.",
    calendarTitle: `Телефонний дзвінок із ${F}`,
  },
};

/** The language an email is actually written in: the one asked for, once it has been reviewed. */
export function emailLanguage(asked: Language, reviewed: readonly Language[] = REVIEWED_EMAIL_LANGUAGES): Language {
  return reviewed.includes(asked) ? asked : "en";
}

export function variantOf(kind: JobKind, version: number): Variant {
  if (kind === "cancellation") return "cancelled";
  if (kind === "reminder-day-before") return "day-before";
  if (kind === "reminder-same-day") return "same-day";
  return version > 1 ? "moved" : "confirmed";
}

const esc = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// Newer runtimes put a narrow no-break space before "AM"; some mail clients show it as a box.
const format = (ms: number, locale: string, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(locale, { timeZone: OFFICE.timeZone, ...options }).format(ms).replace(/[\u202f\u00a0]/g, " ");

export function renderNotice(input: NoticeInput, reviewed: readonly Language[] = REVIEWED_EMAIL_LANGUAGES): Notice {
  const language = emailLanguage(input.language, reviewed);
  const c = COPY[language];
  const variant = variantOf(input.kind, input.version);
  const { broward, miamiDade } = FIRM.phones;

  const longDay = format(input.start, c.locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const shortDay = format(input.start, c.locale, { weekday: "short", month: "short", day: "numeric" });
  const time = format(input.start, c.locale, { hour: "numeric", minute: "2-digit" });
  const whenLine = `${longDay}, ${time} (${c.zone})`;
  const whenLabel = variant === "cancelled" ? c.cancelledWhen : c.when;
  const name = input.firstName.trim() || "";
  const active = variant !== "cancelled";
  const link = active ? input.manageUrl : input.scheduleUrl;
  const linkIntro = active ? c.manage : c.bookAgain;
  const linkLabel = active ? c.manageButton : c.bookAgainButton;
  const phoneLine = link ? c.orCall(broward, miamiDade) : c.call(broward, miamiDade);

  const subject = c.subject[variant](shortDay, time);
  const lead = c.lead[variant](input.durationMin);
  const showPrepare = variant === "confirmed" || variant === "moved" || variant === "day-before";

  // ---- plain text ----------------------------------------------------------
  const lines: string[] = [c.hello(name), "", lead, "", `${whenLabel}: ${whenLine}`, `${c.reference}: ${input.ref}`];
  if (active) lines.push("", c.willCall);
  if (showPrepare) lines.push("", c.prepareTitle, ...c.prepare.map((q, i) => `  ${i + 1}. ${q}`));
  lines.push("");
  if (link) lines.push(linkIntro, link);
  lines.push(phoneLine, "", c.disclaimer, "", FIRM.name, FIRM.address);
  const text = lines.join("\n");

  // ---- html ----------------------------------------------------------------
  const sans = "font-family:Arial,Helvetica,sans-serif;";
  const p = (body: string, extra = "") => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;${extra}">${body}</p>`;
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 16px 4px 0;${sans}font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#55617a;vertical-align:top;white-space:nowrap;">${esc(label)}</td>` +
    `<td style="padding:4px 0;font-size:17px;line-height:1.4;color:#0b1a2e;${variant === "cancelled" && label === whenLabel ? "text-decoration:line-through;" : ""}">${esc(value)}</td></tr>`;
  const html = [
    `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>`,
    `<body style="margin:0;padding:0;background:#f0ebe2;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0ebe2;"><tr><td align="center" style="padding:24px 12px;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Georgia,'Times New Roman',serif;color:#131c2b;">`,
    `<tr><td style="background:#0b1a2e;padding:22px 28px;font-size:19px;color:#ffffff;">Muroff, Milestone <span style="color:#c9a83e;">&amp;</span> Milestone` +
      `<div style="${sans}font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#c9a83e;margin-top:6px;">${esc(FIRM.tagline)}</div></td></tr>`,
    `<tr><td style="padding:28px 28px 8px;">`,
    p(esc(c.hello(name))),
    p(esc(lead)),
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;padding:14px 18px;background:#faf8f4;border-left:3px solid #b8942e;border-radius:6px;width:100%;">`,
    row(whenLabel, whenLine),
    row(c.reference, input.ref),
    `</table>`,
    active ? p(esc(c.willCall)) : "",
    showPrepare
      ? p(esc(c.prepareTitle), "margin-bottom:8px;") +
        `<ol style="margin:0 0 20px;padding-left:22px;font-size:16px;line-height:1.55;">${c.prepare.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>`
      : "",
    link
      ? p(esc(linkIntro), "margin-bottom:12px;") +
        `<p style="margin:0 0 16px;"><a href="${esc(link)}" style="display:inline-block;background:#0b1a2e;color:#ffffff;text-decoration:none;${sans}font-size:15px;font-weight:bold;padding:13px 24px;border-radius:999px;">${esc(linkLabel)}</a></p>`
      : "",
    p(esc(phoneLine), `${sans}font-size:14px;color:#2b3648;`),
    `</td></tr>`,
    `<tr><td style="padding:18px 28px 22px;background:#faf8f4;${sans}font-size:12px;line-height:1.5;color:#55617a;">${esc(c.disclaimer)}<br><br>${esc(FIRM.name)}<br>${esc(FIRM.address)}</td></tr>`,
    `</table></td></tr></table></body></html>`,
  ].join("");

  const ics =
    variant === "confirmed" || variant === "moved"
      ? calendarFile({
          ref: input.ref,
          version: input.version,
          start: input.start,
          durationMin: input.durationMin,
          title: c.calendarTitle,
          description: `${c.willCall} ${c.reference}: ${input.ref}. ${c.call(broward, miamiDade)}`,
          now: input.now,
        })
      : null;

  return { variant, language, subject, text, html, ics };
}

// ---- calendar file ----------------------------------------------------------

const icsStamp = (ms: number): string => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const icsText = (value: string): string =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Fold a content line at 75 bytes, never inside a character (RFC 5545, 3.1). */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of Array.from(line)) {
    const size = Buffer.byteLength(ch, "utf8");
    const limit = out.length === 0 ? 75 : 74; // a continuation line starts with one space
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/**
 * One event per booking reference. A moved call carries the same UID with a
 * higher SEQUENCE, so a calendar that already holds the event updates it. The
 * manage link is deliberately left out: calendars sync to places an inbox
 * does not.
 */
export function calendarFile(input: {
  ref: string;
  version: number;
  start: number;
  durationMin: number;
  title: string;
  description: string;
  now: number;
}): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Muroff Milestone & Milestone//Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.ref}@milestonelawfl.com`,
    `SEQUENCE:${Math.max(0, input.version - 1)}`,
    `DTSTAMP:${icsStamp(input.now)}`,
    `DTSTART:${icsStamp(input.start)}`,
    `DTEND:${icsStamp(input.start + input.durationMin * 60_000)}`,
    `SUMMARY:${icsText(input.title)}`,
    `DESCRIPTION:${icsText(input.description)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
