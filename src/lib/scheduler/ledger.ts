import { candidateStarts, computeSlots, occupied } from "./availability";
import { HOLD_TTL_MS } from "./config";
import type {
  CallOutcome,
  CallbackStatus,
  DeskBlockResult,
  DeskCallbackResult,
  DeskClosure,
  DeskClosureResult,
  DeskInsights,
  DeskOutcomeResult,
  DeskOverview,
  DeskPastCall,
  FunnelCounts,
  InsightMonth,
} from "./desk-types";
import { dateKey } from "./time";
import { overlaps } from "./types";
import type { Contact, Interval, Language, OfficeRules, ServiceRule, Slot, Topic } from "./types";

/**
 * The reservation ledger: the one place a time can be held, booked, moved or
 * released. Every operation is all-or-nothing.
 *
 * Rules it enforces, whichever implementation sits behind it:
 *  - one active allocation per resource per occupied interval (call + buffer);
 *  - a hold is short, server-timed and owned by one session;
 *  - a booking is confirmed once, under one public reference, and a repeated
 *    request with the same key returns the same answer;
 *  - a reschedule keeps the original time until the new one is secured;
 *  - a cancel or move with an out-of-date version changes nothing;
 *  - a queued notice is taken by one sender at a time, checked against the
 *    booking at that moment, and never sent late or twice.
 *
 * MemoryLedger below is the reference implementation used by the tests and by
 * local development. The production ledger runs the same operations as
 * Postgres functions (supabase/migrations/0001_scheduler_ledger.sql).
 */

export type HoldResult =
  | { ok: true; holdId: string; resourceId: string; start: number; expiresAt: number }
  | { ok: false; reason: "invalid-slot" | "unavailable" | "paused"; alternatives: number[] };

export type ConfirmResult =
  | { status: "confirmed"; ref: string; version: number; start: number; resourceId: string }
  | { status: "expired" | "not-owner" | "unverified" | "paused" };

export type ChangeResult =
  | { status: "moved"; ref: string; version: number; start: number; resourceId: string }
  | { status: "not-found" | "cancelled" | "stale" | "expired" | "not-owner" };

export type CancelResult =
  | { status: "cancelled"; ref: string; version: number }
  | { status: "not-found" | "stale" };

export type BlockResult =
  | { ok: true; blockId: string }
  | { ok: false; reason: "has-booking" | "held"; refs: string[] };

export interface Appointment {
  ref: string;
  serviceId: string;
  resourceId: string;
  start: number;
  occupiedEnd: number;
  status: "confirmed" | "cancelled";
  version: number;
  contactId: string;
  createdAt: number;
  /** When it was last moved or cancelled. */
  updatedAt?: number;
  /** What became of the call, once staff have marked it. */
  outcome?: CallOutcome;
  outcomeAt?: number;
  outcomeBy?: string;
}

export const TOPICS: readonly Topic[] = ["wills-trusts", "real-estate", "deed-review", "help-me-choose"];
export const OUTCOMES: readonly CallOutcome[] = ["held", "missed", "engaged"];

export type JobKind = "confirmation" | "reminder-day-before" | "reminder-same-day" | "cancellation";

export interface Job {
  id: string;
  ref: string;
  kind: JobKind;
  channel: "email" | "sms";
  runAt: number;
  status: "pending" | "sent" | "cancelled" | "failed";
  /** The booking version this notice was queued for. */
  forVersion: number;
  attempts: number;
  /** A sender's lease, or the end of a back-off. The job is not offered before it. */
  lockedUntil: number | null;
  createdAt: number;
  sentAt?: number;
  lastError?: string;
}

/** A queued notice handed to a sender, with what the message needs and no more. */
export interface OutboundNotice {
  jobId: string;
  kind: JobKind;
  channel: "email" | "sms";
  ref: string;
  version: number;
  start: number;
  durationMin: number;
  firstName: string;
  email: string;
  language: Language;
  attempt: number;
  /** When the notice was queued. A sender stamps the message from this, so a retry is identical. */
  queuedAt: number;
}

export type FinishStatus = "sent" | "retry" | "failed" | "cancelled" | "not-found";

/**
 * What the office is told: a call was booked, moved or cancelled, or someone
 * asked to be called back. It carries a snapshot taken when that happened, so
 * staff can act on it without opening anything else.
 */
export type OfficeNoticeKind = "booked" | "moved" | "cancelled" | "callback";

export interface OfficeNotice {
  id: string;
  kind: OfficeNoticeKind;
  ref: string;
  firstName: string;
  lastName?: string;
  phone: string;
  email?: string;
  language: Language;
  topic: Topic;
  /** The call's time. Absent for a callback request. */
  start?: number;
  /** For a moved call, the time it had before. */
  priorStart?: number;
  attempt: number;
  createdAt: number;
}

export type OfficeFinishStatus = "sent" | "retry" | "failed" | "not-found";

/** What the manage link shows. No contact details. */
export interface AppointmentView {
  ref: string;
  status: "confirmed" | "cancelled";
  version: number;
  start: number;
}

export const JOB_LEASE_MS = 5 * 60 * 1000;
export const JOB_MAX_ATTEMPTS = 5;

export interface AuditEntry {
  at: number;
  actor: string;
  action: string;
  ref?: string;
  prior?: unknown;
  detail?: unknown;
}

export interface CallbackInput {
  firstName: string;
  phone: string;
  language: Language;
  topic: Topic;
  idempotencyKey: string;
  now: number;
}

export class CallbackStorageError extends Error {
  constructor() {
    super("The callback request could not be stored. Show the office numbers; do not claim success.");
    this.name = "CallbackStorageError";
  }
}

export interface Ledger {
  availability(serviceId: string, now: number): Promise<Slot[]>;
  placeHold(input: { serviceId: string; start: number; sessionKey: string; now: number }): Promise<HoldResult>;
  confirm(input: {
    holdId: string;
    sessionKey: string;
    contact: Contact;
    idempotencyKey: string;
    now: number;
  }): Promise<ConfirmResult>;
  reschedule(input: {
    ref: string;
    expectedVersion: number;
    holdId: string;
    sessionKey: string;
    idempotencyKey: string;
    now: number;
  }): Promise<ChangeResult>;
  cancel(input: { ref: string; expectedVersion: number; idempotencyKey: string; now: number }): Promise<CancelResult>;
  requestCallback(input: CallbackInput): Promise<{ ref: string }>;
  /** A booking's current state, for the holder of its manage link. */
  lookup(ref: string): Promise<AppointmentView | null>;
  /** Take due notices under a lease. With `ref`, only that booking's. */
  claimJobs(input: { now: number; limit?: number; ref?: string }): Promise<OutboundNotice[]>;
  /** Record what happened to a taken notice. */
  finishJob(input: { jobId: string; ok: boolean; detail?: string; now: number }): Promise<FinishStatus>;
  /** Take the notices waiting to be sent to the office, under a lease. */
  claimOfficeNotices(input: { now: number; limit?: number }): Promise<OfficeNotice[]>;
  /** Record what happened to a taken office notice. */
  finishOfficeNotice(input: { id: string; ok: boolean; detail?: string; now: number }): Promise<OfficeFinishStatus>;
  /** Count one request against a bucket. True while the bucket is within its limit for the window. */
  rateHit(input: { bucket: string; limit: number; windowSec: number; now: number }): Promise<boolean>;
  /**
   * Count one visitor starting to book: once per browser session per office
   * day, with the topic they chose and nothing else. It is a count for the
   * firm's own funnel; a caller must never let a failure here stop a booking.
   */
  bookingStarted(input: { sessionKey: string; topic: Topic; now: number }): Promise<void>;

  // ---- the staff desk: served only to a signed-in member of staff ----------
  /** The calls ahead, the callback queue and anything that went wrong. */
  deskOverview(input: { now: number; days?: number }): Promise<DeskOverview>;
  /** Take a callback, mark it done, or put it back in the queue. */
  deskCallback(input: { ref: string; action: "take" | "done" | "reopen"; actor: string; now: number }): Promise<DeskCallbackResult>;
  /** Take time off the calendar. Never displaces a booking or a live hold. */
  deskBlock(input: { resourceId: string; start: number; end: number; note?: string; actor: string; now: number }): Promise<DeskBlockResult>;
  deskUnblock(input: { id: string; actor: string; now: number }): Promise<{ ok: boolean }>;
  /** Close an office date to online booking, or open it again. Calls already booked that day stay booked. */
  deskClosure(input: { date: string; reason?: string; remove?: boolean; actor: string; now: number }): Promise<DeskClosureResult>;
  /** Calls whose time has passed, newest first, for marking what became of them. */
  deskPastCalls(input: { now: number; days?: number }): Promise<DeskPastCall[]>;
  /** Record what became of a call (held, missed, engaged), or clear a mark made by mistake. */
  deskOutcome(input: { ref: string; outcome: CallOutcome | "clear"; actor: string; now: number }): Promise<DeskOutcomeResult>;
  /** The funnel, month by month and topic by topic. Counts only. */
  deskInsights(input: { now: number; months?: number }): Promise<DeskInsights>;
}

interface Allocation {
  id: string;
  resourceId: string;
  interval: Interval;
  kind: "hold" | "appointment" | "block" | "external";
  /** Hold id, appointment reference or block id. */
  ownerId: string;
}

interface Hold {
  id: string;
  serviceId: string;
  sessionKey: string;
  start: number;
  resourceId: string;
  expiresAt: number;
}

const HOUR = 3_600_000;

export class MemoryLedger implements Ledger {
  private allocations: Allocation[] = [];
  private holds = new Map<string, Hold>();
  private appointments = new Map<string, Appointment>();
  private contacts = new Map<string, Contact>();
  private idempotency = new Map<string, unknown>();
  private paused = new Set<string>();
  private seq = 0;
  private refSeq = 1041;

  readonly jobs: Job[] = [];
  readonly audit: AuditEntry[] = [];
  readonly callbacks: Array<{ ref: string; firstName: string; phone: string; language: Language; topic: Topic; createdAt: number; status: CallbackStatus; owner: string | null }> = [];

  /** One entry for every booking, move, cancellation and callback request, for the office. */
  readonly officeNotices: Array<OfficeNotice & { status: "pending" | "sent" | "failed"; lockedUntil: number | null; lastError?: string }> = [];

  /** Test hook: simulate the callback queue being unreachable. */
  failCallbackStorage = false;

  constructor(
    private readonly office: OfficeRules,
    private readonly services: ServiceRule[],
  ) {}

  // ---- reads -------------------------------------------------------------

  async availability(serviceId: string, now: number): Promise<Slot[]> {
    const service = this.service(serviceId);
    if (!service) return [];
    this.purgeExpired(now);
    return computeSlots({ service, office: this.rules(), nowMs: now, busy: this.busyMap(), paused: this.paused });
  }

  getAppointment(ref: string): Appointment | undefined {
    const found = this.appointments.get(ref);
    return found ? { ...found } : undefined;
  }

  pendingJobs(ref: string): Job[] {
    return this.jobs.filter((j) => j.ref === ref && j.status === "pending");
  }

  // ---- visitor operations ------------------------------------------------

  async placeHold(input: { serviceId: string; start: number; sessionKey: string; now: number }): Promise<HoldResult> {
    const { serviceId, start, sessionKey, now } = input;
    const service = this.service(serviceId);
    this.purgeExpired(now);
    if (!service || !candidateStarts(service, this.rules(), now).includes(start)) {
      return { ok: false, reason: "invalid-slot", alternatives: [] };
    }
    // One hold per session: asking for another time gives the first one back.
    for (const hold of Array.from(this.holds.values())) {
      if (hold.sessionKey === sessionKey) this.dropHold(hold.id);
    }
    const need = occupied(start, service);
    const eligible = service.resourceIds.filter((id) => !this.paused.has(id));
    const resourceId = eligible.find((id) => !this.isBusy(id, need));
    if (!resourceId) {
      const later = (await this.availability(serviceId, now)).map((s) => s.start).filter((s) => s > start);
      return { ok: false, reason: eligible.length === 0 ? "paused" : "unavailable", alternatives: later.slice(0, 3) };
    }
    const holdId = this.id("h");
    const expiresAt = now + HOLD_TTL_MS;
    this.holds.set(holdId, { id: holdId, serviceId, sessionKey, start, resourceId, expiresAt });
    this.allocations.push({ id: this.id("a"), resourceId, interval: need, kind: "hold", ownerId: holdId });
    return { ok: true, holdId, resourceId, start, expiresAt };
  }

  async confirm(input: {
    holdId: string;
    sessionKey: string;
    contact: Contact;
    idempotencyKey: string;
    now: number;
  }): Promise<ConfirmResult> {
    const replay = this.idempotency.get(input.idempotencyKey) as ConfirmResult | undefined;
    if (replay) return replay;
    const { holdId, sessionKey, contact, now } = input;
    this.purgeExpired(now);
    const hold = this.holds.get(holdId);
    if (!hold) return { status: "expired" };
    if (hold.sessionKey !== sessionKey) return { status: "not-owner" };
    if (!contact.verifiedChannel) return { status: "unverified" };
    if (this.paused.has(hold.resourceId)) {
      this.dropHold(holdId);
      return { status: "paused" };
    }
    const service = this.service(hold.serviceId)!;
    const ref = `MM-${++this.refSeq}`;
    const contactId = this.id("c");
    this.contacts.set(contactId, { ...contact });
    const need = occupied(hold.start, service);
    this.appointments.set(ref, {
      ref,
      serviceId: service.id,
      resourceId: hold.resourceId,
      start: hold.start,
      occupiedEnd: need.end,
      status: "confirmed",
      version: 1,
      contactId,
      createdAt: now,
    });
    this.adoptHold(holdId, ref);
    this.enqueue(ref, hold.start, contact, now, 1);
    this.audit.push({ at: now, actor: "visitor", action: "confirmed", ref, detail: { start: hold.start, resourceId: hold.resourceId } });
    this.tellOffice("booked", ref, contact, now, hold.start);
    const result: ConfirmResult = { status: "confirmed", ref, version: 1, start: hold.start, resourceId: hold.resourceId };
    this.idempotency.set(input.idempotencyKey, result);
    return result;
  }

  async reschedule(input: {
    ref: string;
    expectedVersion: number;
    holdId: string;
    sessionKey: string;
    idempotencyKey: string;
    now: number;
  }): Promise<ChangeResult> {
    const replay = this.idempotency.get(input.idempotencyKey) as ChangeResult | undefined;
    if (replay) return replay;
    const { ref, expectedVersion, holdId, sessionKey, now } = input;
    this.purgeExpired(now);
    const appointment = this.appointments.get(ref);
    if (!appointment) return { status: "not-found" };
    if (appointment.status === "cancelled") return { status: "cancelled" };
    if (appointment.version !== expectedVersion) return { status: "stale" };
    const hold = this.holds.get(holdId);
    // Every failure below returns before anything is touched: the original stays booked.
    if (!hold) return { status: "expired" };
    if (hold.sessionKey !== sessionKey) return { status: "not-owner" };
    const service = this.service(hold.serviceId)!;
    const prior = { start: appointment.start, resourceId: appointment.resourceId, version: appointment.version };
    // The swap: release the old time, adopt the held one, in one step.
    this.allocations = this.allocations.filter((a) => !(a.kind === "appointment" && a.ownerId === ref));
    this.adoptHold(holdId, ref);
    appointment.start = hold.start;
    appointment.resourceId = hold.resourceId;
    appointment.occupiedEnd = occupied(hold.start, service).end;
    appointment.version += 1;
    appointment.updatedAt = now;
    for (const job of this.pendingJobs(ref)) job.status = "cancelled";
    this.enqueue(ref, hold.start, this.contacts.get(appointment.contactId)!, now, appointment.version);
    this.audit.push({ at: now, actor: "visitor", action: "moved", ref, prior, detail: { start: hold.start, resourceId: hold.resourceId } });
    this.tellOffice("moved", ref, this.contacts.get(appointment.contactId)!, now, hold.start, prior.start);
    const result: ChangeResult = { status: "moved", ref, version: appointment.version, start: hold.start, resourceId: hold.resourceId };
    this.idempotency.set(input.idempotencyKey, result);
    return result;
  }

  async cancel(input: { ref: string; expectedVersion: number; idempotencyKey: string; now: number }): Promise<CancelResult> {
    const replay = this.idempotency.get(input.idempotencyKey) as CancelResult | undefined;
    if (replay) return replay;
    const { ref, expectedVersion, now } = input;
    const appointment = this.appointments.get(ref);
    if (!appointment) return { status: "not-found" };
    if (appointment.status === "cancelled" || appointment.version !== expectedVersion) return { status: "stale" };
    const prior = { start: appointment.start, version: appointment.version };
    appointment.status = "cancelled";
    appointment.version += 1;
    appointment.updatedAt = now;
    this.allocations = this.allocations.filter((a) => !(a.kind === "appointment" && a.ownerId === ref));
    for (const job of this.pendingJobs(ref)) job.status = "cancelled";
    this.jobs.push({
      id: this.id("j"),
      ref,
      kind: "cancellation",
      channel: "email",
      runAt: now,
      status: "pending",
      forVersion: appointment.version,
      attempts: 0,
      lockedUntil: null,
      createdAt: now,
    });
    this.audit.push({ at: now, actor: "visitor", action: "cancelled", ref, prior });
    this.tellOffice("cancelled", ref, this.contacts.get(appointment.contactId)!, now, appointment.start);
    const result: CancelResult = { status: "cancelled", ref, version: appointment.version };
    this.idempotency.set(input.idempotencyKey, result);
    return result;
  }

  async requestCallback(input: CallbackInput): Promise<{ ref: string }> {
    const replay = this.idempotency.get(input.idempotencyKey) as { ref: string } | undefined;
    if (replay) return replay;
    if (this.failCallbackStorage) throw new CallbackStorageError();
    const ref = `CB-${String(this.callbacks.length + 8).padStart(2, "0")}`;
    this.callbacks.push({
      ref,
      firstName: input.firstName,
      phone: input.phone,
      language: input.language,
      topic: input.topic,
      createdAt: input.now,
      status: "open",
      owner: null,
    });
    this.audit.push({ at: input.now, actor: "visitor", action: "callback-requested", ref });
    this.tellOffice("callback", ref, input, input.now);
    const result = { ref };
    this.idempotency.set(input.idempotencyKey, result);
    return result;
  }

  // ---- notices -------------------------------------------------------------

  async lookup(ref: string): Promise<AppointmentView | null> {
    const found = this.appointments.get(ref);
    return found ? { ref: found.ref, status: found.status, version: found.version, start: found.start } : null;
  }

  async claimJobs(input: { now: number; limit?: number; ref?: string }): Promise<OutboundNotice[]> {
    const { now, ref } = input;
    const limit = Math.max(1, Math.min(input.limit ?? 20, 50));
    const due = this.jobs
      .filter((j) => j.status === "pending" && j.runAt <= now && (j.lockedUntil === null || j.lockedUntil <= now) && (!ref || j.ref === ref))
      .sort((a, b) => a.runAt - b.runAt)
      .slice(0, limit);
    const taken: OutboundNotice[] = [];
    for (const job of due) {
      const appointment = this.appointments.get(job.ref)!;
      const contact = this.contacts.get(appointment.contactId)!;
      const live = job.kind !== "cancellation";
      // Checked at the moment of sending: the booking may have moved on since the notice was queued.
      const skip =
        job.forVersion !== appointment.version || appointment.status !== (live ? "confirmed" : "cancelled")
          ? "superseded"
          : (live && now >= appointment.start) || (job.kind === "reminder-day-before" && now >= appointment.start - 2 * HOUR)
            ? "too-late"
            : null;
      if (skip) {
        job.status = "cancelled";
        job.lastError = skip;
        job.lockedUntil = null;
        continue;
      }
      job.attempts += 1;
      job.lockedUntil = now + JOB_LEASE_MS;
      taken.push({
        jobId: job.id,
        kind: job.kind,
        channel: job.channel,
        ref: job.ref,
        version: job.forVersion,
        start: appointment.start,
        durationMin: this.service(appointment.serviceId)!.durationMin,
        firstName: contact.firstName,
        email: contact.email,
        language: contact.language,
        attempt: job.attempts,
        queuedAt: job.createdAt,
      });
    }
    return taken;
  }

  async finishJob(input: { jobId: string; ok: boolean; detail?: string; now: number }): Promise<FinishStatus> {
    const job = this.jobs.find((j) => j.id === input.jobId);
    if (!job) return "not-found";
    // Withdrawn while it was being sent (the booking changed), or already settled: leave it.
    if (job.status !== "pending") return job.status;
    if (input.ok) {
      job.status = "sent";
      job.sentAt = input.now;
      job.lockedUntil = null;
      job.lastError = undefined;
      this.audit.push({ at: input.now, actor: "system", action: "notice-sent", ref: job.ref, detail: { kind: job.kind, channel: job.channel, attempt: job.attempts } });
      return "sent";
    }
    job.lastError = input.detail?.slice(0, 300);
    if (job.attempts >= JOB_MAX_ATTEMPTS) {
      job.status = "failed";
      job.lockedUntil = null;
      this.audit.push({ at: input.now, actor: "system", action: "notice-failed", ref: job.ref, detail: { kind: job.kind, channel: job.channel, attempts: job.attempts } });
      return "failed";
    }
    job.lockedUntil = input.now + 2 ** job.attempts * 60_000; // back off 2, 4, 8, 16 minutes
    return "retry";
  }

  // ---- request limits -------------------------------------------------------

  private readonly rate = new Map<string, number>();

  async rateHit(input: { bucket: string; limit: number; windowSec: number; now: number }): Promise<boolean> {
    if (!input.bucket || input.limit < 1) return false;
    const windowMs = Math.max(1, Math.min(input.windowSec, 86_400)) * 1000;
    const key = `${input.bucket}|${Math.floor(input.now / windowMs) * windowMs}`;
    const hits = (this.rate.get(key) ?? 0) + 1;
    this.rate.set(key, hits);
    return hits <= input.limit;
  }

  // ---- the funnel's first step --------------------------------------------------

  /** One entry per browser session per office day: the day and the topic, nothing about the visitor. */
  private readonly starts = new Map<string, { day: string; topic: Topic }>();

  /** Test hook: simulate the count being unreachable. A booking must go through regardless. */
  failStartCount = false;

  async bookingStarted(input: { sessionKey: string; topic: Topic; now: number }): Promise<void> {
    if (this.failStartCount) throw new Error("The start could not be counted.");
    if (input.sessionKey.length < 8 || !TOPICS.includes(input.topic)) return;
    const day = dateKey(input.now, this.office.timeZone);
    const key = `${input.sessionKey}|${day}`;
    // The first topic of the day stands: choosing another time, or another topic, is the same visit.
    if (!this.starts.has(key)) this.starts.set(key, { day, topic: input.topic });
  }

  // ---- telling the office ---------------------------------------------------

  async claimOfficeNotices(input: { now: number; limit?: number }): Promise<OfficeNotice[]> {
    const limit = Math.max(1, Math.min(input.limit ?? 20, 50));
    const due = this.officeNotices
      .filter((n) => n.status === "pending" && (n.lockedUntil === null || n.lockedUntil <= input.now))
      .slice(0, limit);
    return due.map((n) => {
      n.attempt += 1;
      n.lockedUntil = input.now + JOB_LEASE_MS;
      return {
        id: n.id,
        kind: n.kind,
        ref: n.ref,
        firstName: n.firstName,
        lastName: n.lastName,
        phone: n.phone,
        email: n.email,
        language: n.language,
        topic: n.topic,
        start: n.start,
        priorStart: n.priorStart,
        attempt: n.attempt,
        createdAt: n.createdAt,
      };
    });
  }

  async finishOfficeNotice(input: { id: string; ok: boolean; detail?: string; now: number }): Promise<OfficeFinishStatus> {
    const notice = this.officeNotices.find((n) => n.id === input.id);
    if (!notice) return "not-found";
    if (notice.status !== "pending") return notice.status;
    if (input.ok) {
      notice.status = "sent";
      notice.lockedUntil = null;
      notice.lastError = undefined;
      return "sent";
    }
    notice.lastError = input.detail?.slice(0, 300);
    if (notice.attempt >= JOB_MAX_ATTEMPTS) {
      notice.status = "failed";
      notice.lockedUntil = null;
      this.audit.push({ at: input.now, actor: "system", action: "office-notice-failed", ref: notice.ref, detail: { kind: notice.kind, attempts: notice.attempt } });
      return "failed";
    }
    notice.lockedUntil = input.now + 2 ** notice.attempt * 60_000; // back off 2, 4, 8, 16 minutes
    return "retry";
  }

  /** Written in the same step as the change it reports, so none can be missed. */
  private tellOffice(
    kind: OfficeNoticeKind,
    ref: string,
    who: { firstName: string; lastName?: string; phone: string; email?: string; language: Language; topic: Topic },
    now: number,
    start?: number,
    priorStart?: number,
  ): void {
    this.officeNotices.push({
      id: this.id("o"),
      kind,
      ref,
      firstName: who.firstName,
      lastName: who.lastName,
      phone: who.phone,
      email: who.email,
      language: who.language,
      topic: who.topic,
      start,
      priorStart,
      attempt: 0,
      createdAt: now,
      status: "pending",
      lockedUntil: null,
    });
  }

  // ---- staff operations ---------------------------------------------------

  /** Take a time off the calendar. Never displaces a booking or a live hold. */
  block(input: { resourceId: string; start: number; end: number; actor: string; reason: string; now: number }): BlockResult {
    this.purgeExpired(input.now);
    const interval = { start: input.start, end: input.end };
    const clash = this.allocations.filter((a) => a.resourceId === input.resourceId && overlaps(a.interval, interval));
    const booked = clash.filter((a) => a.kind === "appointment").map((a) => a.ownerId);
    if (booked.length > 0) return { ok: false, reason: "has-booking", refs: booked };
    if (clash.some((a) => a.kind === "hold")) return { ok: false, reason: "held", refs: [] };
    const blockId = this.id("b");
    this.allocations.push({ id: this.id("a"), resourceId: input.resourceId, interval, kind: "block", ownerId: blockId });
    this.audit.push({ at: input.now, actor: input.actor, action: "blocked", detail: { ...input, blockId } });
    return { ok: true, blockId };
  }

  unblock(blockId: string, actor: string, now: number): void {
    this.allocations = this.allocations.filter((a) => !(a.kind === "block" && a.ownerId === blockId));
    this.audit.push({ at: now, actor, action: "unblocked", detail: { blockId } });
  }

  /** A stale calendar connection closes that resource to new bookings. */
  setSync(resourceId: string, state: "ok" | "stale", now: number): void {
    if (state === "stale") this.paused.add(resourceId);
    else this.paused.delete(resourceId);
    this.audit.push({ at: now, actor: "system", action: `sync-${state}`, detail: { resourceId } });
  }

  // ---- the staff desk -------------------------------------------------------

  /** Dates the desk has closed, on top of the ones the office started with. */
  private readonly extraClosures: DeskClosure[] = [];
  /** Dates the desk has opened again. */
  private readonly reopened = new Set<string>();
  private readonly blockNotes = new Map<string, string>();

  /** The office rules as they stand now, with the desk's closures applied. */
  private rules(): OfficeRules {
    const closures = new Set([...this.office.closures, ...this.extraClosures.map((c) => c.date)]);
    for (const date of Array.from(this.reopened)) closures.delete(date);
    return { ...this.office, closures: Array.from(closures).sort() };
  }

  async deskOverview(input: { now: number; days?: number }): Promise<DeskOverview> {
    const { now } = input;
    const days = Math.max(1, Math.min(input.days ?? 14, 60));
    const DAY = 24 * HOUR;
    const today = dateKey(now, this.office.timeZone);
    const appointments = Array.from(this.appointments.values())
      .filter((a) =>
        a.status === "confirmed"
          ? dateKey(a.start, this.office.timeZone) >= today && a.start < now + days * DAY
          : (a.updatedAt ?? a.createdAt) >= now - 2 * DAY,
      )
      .sort((a, b) => a.start - b.start)
      .map((a) => {
        const c = this.contacts.get(a.contactId)!;
        return {
          ref: a.ref,
          status: a.status,
          version: a.version,
          start: a.start,
          resourceId: this.allocations.find((x) => x.kind === "appointment" && x.ownerId === a.ref)?.resourceId ?? null,
          topic: c.topic,
          firstName: c.firstName,
          lastName: c.lastName,
          phone: c.phone,
          email: c.email,
          language: c.language,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt ?? a.createdAt,
        };
      });
    const reasons = new Map(this.extraClosures.map((c) => [c.date, c.reason]));
    const service = this.services[0];
    return {
      now,
      calendar: {
        timeZone: this.office.timeZone,
        hours: this.office.hours,
        durationMin: service?.durationMin ?? 20,
        bufferAfterMin: service?.bufferAfterMin ?? 0,
        stepMin: service?.stepMin ?? 30,
      },
      appointments,
      callbacks: this.callbacks.filter((k) => k.status !== "done" || k.createdAt >= now - 2 * DAY).map((k) => ({ ...k })),
      failedNotices: this.jobs
        .filter((j) => j.status === "failed")
        .map((j) => {
          const a = this.appointments.get(j.ref)!;
          const c = this.contacts.get(a.contactId)!;
          return { ref: j.ref, kind: j.kind, firstName: c.firstName, phone: c.phone, start: a.start };
        }),
      officeFailed: this.officeNotices.filter((n) => n.status === "failed").length,
      resources: Array.from(new Set(this.services.flatMap((s) => s.resourceIds)))
        .sort()
        .map((id) => ({ id, name: id, active: true, syncState: this.paused.has(id) ? ("stale" as const) : ("ok" as const) })),
      blocks: this.allocations
        .filter((a) => a.kind === "block" && a.interval.end > now)
        .sort((a, b) => a.interval.start - b.interval.start)
        .map((a) => ({ id: a.ownerId, resourceId: a.resourceId, start: a.interval.start, end: a.interval.end, note: this.blockNotes.get(a.ownerId) ?? null })),
      closures: this.rules()
        .closures.filter((date) => date >= today)
        .map((date) => ({ date, reason: reasons.get(date) ?? null })),
    };
  }

  async deskCallback(input: { ref: string; action: "take" | "done" | "reopen"; actor: string; now: number }): Promise<DeskCallbackResult> {
    if (!input.actor.trim() || !["take", "done", "reopen"].includes(input.action)) return { ok: false, reason: "invalid" };
    const found = this.callbacks.find((k) => k.ref === input.ref);
    if (!found) return { ok: false, reason: "not-found" };
    const prior = { status: found.status, owner: found.owner };
    if (input.action === "take") {
      found.status = "assigned";
      found.owner = input.actor;
    } else if (input.action === "done") {
      found.status = "done";
      found.owner ??= input.actor;
    } else {
      found.status = "open";
      found.owner = null;
    }
    this.audit.push({ at: input.now, actor: input.actor, action: `callback-${input.action}`, ref: input.ref, prior });
    return { ok: true, status: found.status, owner: found.owner };
  }

  async deskBlock(input: { resourceId: string; start: number; end: number; note?: string; actor: string; now: number }): Promise<DeskBlockResult> {
    const { resourceId, start, end, now } = input;
    const DAY = 24 * HOUR;
    if (!input.actor.trim() || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 31 * DAY || end <= now) {
      return { ok: false, reason: "invalid" };
    }
    if (!this.services.some((s) => s.resourceIds.includes(resourceId))) return { ok: false, reason: "not-found" };
    const result = this.block({ resourceId, start, end, actor: input.actor, reason: input.note ?? "", now });
    if (!result.ok) return result.reason === "has-booking" ? { ok: false, reason: "has-booking", refs: result.refs } : { ok: false, reason: "held" };
    const note = input.note?.trim().slice(0, 200);
    if (note) this.blockNotes.set(result.blockId, note);
    return { ok: true, id: result.blockId };
  }

  async deskUnblock(input: { id: string; actor: string; now: number }): Promise<{ ok: boolean }> {
    if (!input.actor.trim() || !this.allocations.some((a) => a.kind === "block" && a.ownerId === input.id)) return { ok: false };
    this.unblock(input.id, input.actor, input.now);
    this.blockNotes.delete(input.id);
    return { ok: true };
  }

  async deskClosure(input: { date: string; reason?: string; remove?: boolean; actor: string; now: number }): Promise<DeskClosureResult> {
    const { date, now } = input;
    const today = dateKey(now, this.office.timeZone);
    if (!input.actor.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || date < today) {
      return { ok: false, reason: "invalid" };
    }
    const closed = this.rules().closures.includes(date);
    if (input.remove) {
      if (!closed) return { ok: false, reason: "not-found" };
      const at = this.extraClosures.findIndex((c) => c.date === date);
      if (at >= 0) this.extraClosures.splice(at, 1);
      if (this.office.closures.includes(date)) this.reopened.add(date);
      this.audit.push({ at: now, actor: input.actor, action: "closure-removed", detail: { date } });
      return { ok: true, booked: [] };
    }
    const booked = Array.from(this.appointments.values())
      .filter((a) => a.status === "confirmed" && dateKey(a.start, this.office.timeZone) === date)
      .sort((a, b) => a.start - b.start)
      .map((a) => a.ref);
    const reason = input.reason?.trim().slice(0, 120) || null;
    const existing = this.extraClosures.find((c) => c.date === date);
    if (existing) existing.reason = reason;
    else this.extraClosures.push({ date, reason });
    this.reopened.delete(date);
    this.audit.push({ at: now, actor: input.actor, action: "closure-added", detail: { date, booked } });
    // Calls already booked that day stay booked. They are listed so the office can phone them.
    return { ok: true, booked };
  }

  // ---- the staff desk: what became of a call, and the funnel -----------------

  async deskPastCalls(input: { now: number; days?: number }): Promise<DeskPastCall[]> {
    const { now } = input;
    const days = Math.max(1, Math.min(input.days ?? 30, 90));
    return Array.from(this.appointments.values())
      .filter((a) => a.status === "confirmed" && a.start <= now && a.start >= now - days * 24 * HOUR)
      .sort((a, b) => b.start - a.start)
      .map((a) => {
        const c = this.contacts.get(a.contactId)!;
        return {
          ref: a.ref,
          start: a.start,
          topic: c.topic,
          firstName: c.firstName,
          lastName: c.lastName,
          outcome: a.outcome ?? null,
          outcomeBy: a.outcomeBy ?? null,
          outcomeAt: a.outcomeAt ?? null,
        };
      });
  }

  async deskOutcome(input: { ref: string; outcome: CallOutcome | "clear"; actor: string; now: number }): Promise<DeskOutcomeResult> {
    const { outcome, now } = input;
    if (!input.actor.trim() || (outcome !== "clear" && !OUTCOMES.includes(outcome))) return { ok: false, reason: "invalid" };
    const found = this.appointments.get(input.ref);
    if (!found) return { ok: false, reason: "not-found" };
    // A cancelled call has no outcome, and a call that has not happened yet cannot have one.
    if (found.status !== "confirmed") return { ok: false, reason: "cancelled" };
    if (found.start > now) return { ok: false, reason: "not-yet" };
    const prior = { outcome: found.outcome ?? null };
    if (outcome === "clear") {
      delete found.outcome;
      delete found.outcomeAt;
      delete found.outcomeBy;
    } else {
      found.outcome = outcome;
      found.outcomeAt = now;
      found.outcomeBy = input.actor;
    }
    this.audit.push({ at: now, actor: input.actor, action: `outcome-${outcome}`, ref: input.ref, prior });
    return { ok: true, outcome: found.outcome ?? null };
  }

  async deskInsights(input: { now: number; months?: number }): Promise<DeskInsights> {
    const { now } = input;
    const span = Math.max(1, Math.min(input.months ?? 6, 24));
    const zone = this.office.timeZone;
    // The office months in range, as "YYYY-MM", oldest allowed first.
    const [year, month] = dateKey(now, zone).split("-").map(Number);
    const first = new Date(Date.UTC(year, month - 1 - (span - 1), 1));
    const earliest = `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, "0")}`;

    const months = new Map<string, InsightMonth>();
    const at = (key: string): InsightMonth => {
      let entry = months.get(key);
      if (!entry) {
        const zero = () => Object.fromEntries(TOPICS.map((t) => [t, 0])) as Record<Topic, number>;
        entry = { month: key, counts: Object.fromEntries(TOPICS.map((t) => [t, [0, 0, 0, 0]])) as Record<Topic, FunnelCounts>, pending: zero(), unmarked: 0 };
        months.set(key, entry);
      }
      return entry;
    };

    for (const start of Array.from(this.starts.values())) {
      const key = start.day.slice(0, 7);
      if (key >= earliest) at(key).counts[start.topic][0] += 1;
    }
    for (const a of Array.from(this.appointments.values())) {
      // A booking belongs to the month it was made in, whenever the call itself falls.
      const key = dateKey(a.createdAt, zone).slice(0, 7);
      if (key < earliest) continue;
      const topic = this.contacts.get(a.contactId)!.topic;
      const entry = at(key);
      entry.counts[topic][1] += 1;
      if (a.outcome === "held" || a.outcome === "engaged") entry.counts[topic][2] += 1;
      if (a.outcome === "engaged") entry.counts[topic][3] += 1;
      if (a.status === "confirmed" && !a.outcome) {
        entry.pending[topic] += 1;
        if (a.start <= now) entry.unmarked += 1;
      }
    }
    // Everyone who confirmed also started, so the first step is never shown smaller than the second.
    for (const entry of Array.from(months.values())) for (const t of TOPICS) entry.counts[t][0] = Math.max(entry.counts[t][0], entry.counts[t][1]);
    return { now, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)) };
  }

  /**
   * Put a call straight into the past, as if it had been booked earlier. For
   * the demonstration and for tests only: a visitor can never book this way.
   */
  addPastCall(input: { start: number; createdAt: number; contact: Contact; outcome?: CallOutcome; countStart?: boolean }): string {
    const service = this.services[0];
    const ref = `MM-${++this.refSeq}`;
    const contactId = this.id("c");
    this.contacts.set(contactId, { ...input.contact });
    this.appointments.set(ref, {
      ref,
      serviceId: service.id,
      resourceId: service.resourceIds[0],
      start: input.start,
      occupiedEnd: occupied(input.start, service).end,
      status: "confirmed",
      version: 1,
      contactId,
      createdAt: input.createdAt,
      ...(input.outcome ? { outcome: input.outcome, outcomeAt: input.start + HOUR, outcomeBy: "demonstration" } : {}),
    });
    if (input.countStart !== false) {
      const day = dateKey(input.createdAt, this.office.timeZone);
      this.starts.set(`seed-${ref}|${day}`, { day, topic: input.contact.topic });
    }
    return ref;
  }

  /** Count a start with nothing booked after it, for the demonstration and for tests. */
  addStart(input: { at: number; topic: Topic }): void {
    const day = dateKey(input.at, this.office.timeZone);
    this.starts.set(`seed-${this.id("s")}|${day}`, { day, topic: input.topic });
  }

  // ---- internals ----------------------------------------------------------

  private service(id: string): ServiceRule | undefined {
    return this.services.find((s) => s.id === id);
  }

  private id(prefix: string): string {
    return `${prefix}_${++this.seq}`;
  }

  private isBusy(resourceId: string, need: Interval): boolean {
    return this.allocations.some((a) => a.resourceId === resourceId && overlaps(a.interval, need));
  }

  private busyMap(): Map<string, Interval[]> {
    const map = new Map<string, Interval[]>();
    for (const a of this.allocations) {
      const list = map.get(a.resourceId) ?? [];
      list.push(a.interval);
      map.set(a.resourceId, list);
    }
    return map;
  }

  private purgeExpired(now: number): void {
    for (const hold of Array.from(this.holds.values())) {
      if (hold.expiresAt <= now) this.dropHold(hold.id);
    }
  }

  private dropHold(holdId: string): void {
    this.holds.delete(holdId);
    this.allocations = this.allocations.filter((a) => !(a.kind === "hold" && a.ownerId === holdId));
  }

  /** Turn a hold's allocation into the appointment's allocation. */
  private adoptHold(holdId: string, ref: string): void {
    const allocation = this.allocations.find((a) => a.kind === "hold" && a.ownerId === holdId);
    if (allocation) {
      allocation.kind = "appointment";
      allocation.ownerId = ref;
    }
    this.holds.delete(holdId);
  }

  private enqueue(ref: string, start: number, contact: Contact, now: number, forVersion: number): void {
    const add = (kind: JobKind, channel: "email" | "sms", runAt: number) => {
      // A reminder whose moment has already passed is skipped, never sent late.
      if (runAt >= now) {
        this.jobs.push({ id: this.id("j"), ref, kind, channel, runAt, status: "pending", forVersion, attempts: 0, lockedUntil: null, createdAt: now });
      }
    };
    add("confirmation", "email", now);
    add("reminder-day-before", "email", start - 24 * HOUR);
    add("reminder-same-day", contact.smsConsent ? "sms" : "email", start - 2 * HOUR);
  }
}
