import { FIRM } from "./config";

/**
 * A calendar file for a booked call, so a visitor can put it in their own
 * calendar with one click.
 *
 * The file says when the call is, who will ring, the booking reference and
 * the office number. It carries nothing about the visitor and nothing about
 * what the call is for: a calendar is often shared or synced, and the topic of
 * a call to a law firm is nobody else's business. It also leaves out the
 * private link for changing the booking, which stays in the confirmation
 * email.
 *
 * The event's id is built from the reference, and its sequence from the
 * booking's version. Adding the file again after moving the call therefore
 * updates the same entry instead of leaving two.
 */

export interface CallEvent {
  ref: string;
  /** The booking's version; 1 when first confirmed, higher after each move. */
  version: number;
  start: number;
  durationMin: number;
  /** When the file is made. */
  now: number;
}

const stamp = (ms: number): string => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** Text values escape the four characters the format reserves. */
const text = (s: string): string => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines longer than 75 characters are folded: a line break, then one space. */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(` ${line.slice(i, i + 74)}`);
  return parts.join("\r\n");
}

/** The reference, reduced to what is safe in an id and a file name. */
const safeRef = (ref: string): string => ref.replace(/[^A-Za-z0-9-]/g, "").slice(0, 24) || "call";

export function callIcs(event: CallEvent): string {
  const ref = safeRef(event.ref);
  const end = event.start + event.durationMin * 60_000;
  const phone = FIRM.phones.broward;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Muroff Milestone and Milestone//Call booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${ref}@milestonelawfl.com`,
    `SEQUENCE:${Math.max(0, Math.floor(event.version) - 1)}`,
    `DTSTAMP:${stamp(event.now)}`,
    `DTSTART:${stamp(event.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(`Call with ${FIRM.shortName}`)}`,
    `LOCATION:${text("By phone. An attorney will call you.")}`,
    `DESCRIPTION:${text(
      `An attorney from ${FIRM.shortName} will call you at the number you gave. The call lasts about ${event.durationMin} minutes.\n\nReference: ${ref}\nTo move or cancel, use the link in your confirmation email, or call ${phone}.`,
    )}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${text(`Call with ${FIRM.shortName} in 15 minutes`)}`,
    "TRIGGER:-PT15M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export const icsFileName = (ref: string): string => `call-${safeRef(ref)}.ics`;
