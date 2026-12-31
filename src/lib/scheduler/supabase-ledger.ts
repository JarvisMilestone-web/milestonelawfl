import { candidateStarts, computeSlots } from "./availability";
import { INITIAL_CALL, OFFICE } from "./config";
import { CallbackStorageError, OUTCOMES, TOPICS } from "./ledger";
import type {
  AppointmentView,
  CallbackInput,
  CancelResult,
  ChangeResult,
  ConfirmResult,
  FinishStatus,
  HoldResult,
  JobKind,
  Ledger,
  OfficeFinishStatus,
  OfficeNotice,
  OfficeNoticeKind,
  OutboundNotice,
} from "./ledger";
import type {
  CallOutcome,
  CallbackStatus,
  DeskBlockResult,
  DeskCallbackResult,
  DeskClosureResult,
  DeskInsights,
  DeskOutcomeResult,
  DeskOverview,
  DeskPastCall,
  FunnelCounts,
} from "./desk-types";
import type { Contact, Interval, Language, OfficeRules, ServiceRule, Slot, Topic, Weekday } from "./types";

/**
 * The production ledger: the same operations as MemoryLedger, run as Postgres
 * functions in the law firm's own Supabase project (supabase/migrations).
 *
 * Server-side only. It needs the service-role key, which must never reach the
 * browser. The database clock is the authority for holds and expiry; the `now`
 * arguments are used only for the engine's notice and horizon rules.
 *
 * HOW FAR THIS HAS BEEN EXERCISED: the database functions are tested on the
 * live database (supabase/tests/ledger_contract.sql). Reading the calendar and
 * the guard in front of a hold are checked against an answer captured from the
 * live database (supabase-ledger.test.ts). The writes (hold, confirm, move,
 * cancel, callback, notices) have not yet been run from the app against the
 * database, because that needs the service key. Book, move and cancel one
 * test call on the deployed site as soon as the key is in place.
 */

interface ServiceRow {
  id: string;
  name: string;
  duration_min: number;
  buffer_after_min: number;
  step_min: number;
  notice_business_min: number;
  horizon_days: number;
}

interface InputsRow {
  service: ServiceRow | null;
  office_hours: Array<{ weekday: number; open: string; close: string }>;
  closures: string[];
  resources: string[];
  busy: Array<{ resource_id: string; start: string; end: string }>;
}

const OFFICE_TIME_ZONE = "America/New_York";
const DAY = 86_400_000;

export class SupabaseLedger implements Ledger {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const response = await fetch(`${this.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: this.serviceKey,
        authorization: `Bearer ${this.serviceKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Scheduler database call ${fn} failed with status ${response.status}`);
    return (await response.json()) as T;
  }

  private async inputs(serviceId: string, now: number) {
    const row = await this.rpc<InputsRow>("sched_availability_inputs", {
      p_service: serviceId,
      p_from: new Date(now).toISOString(),
      p_to: new Date(now + 60 * DAY).toISOString(),
    });
    if (!row.service) return null;
    const service: ServiceRule = {
      id: row.service.id,
      name: row.service.name,
      durationMin: row.service.duration_min,
      bufferAfterMin: row.service.buffer_after_min,
      stepMin: row.service.step_min,
      noticeBusinessMin: row.service.notice_business_min,
      horizonDays: row.service.horizon_days,
      resourceIds: row.resources,
    };
    const office: OfficeRules = { timeZone: OFFICE_TIME_ZONE, hours: {}, closures: row.closures };
    for (const h of row.office_hours) {
      const day = h.weekday as Weekday;
      (office.hours[day] ??= []).push({ open: h.open, close: h.close });
    }
    const busy = new Map<string, Interval[]>();
    for (const b of row.busy) {
      const list = busy.get(b.resource_id) ?? [];
      list.push({ start: Date.parse(b.start), end: Date.parse(b.end) });
      busy.set(b.resource_id, list);
    }
    return { service, office, busy };
  }

  async availability(serviceId: string, now: number): Promise<Slot[]> {
    const inputs = await this.inputs(serviceId, now);
    if (!inputs) return [];
    return computeSlots({ service: inputs.service, office: inputs.office, nowMs: now, busy: inputs.busy });
  }

  async placeHold(input: { serviceId: string; start: number; sessionKey: string; now: number }): Promise<HoldResult> {
    const inputs = await this.inputs(input.serviceId, input.now);
    // Office hours, notice, horizon and the grid are the engine's job; the database guards overlap.
    if (!inputs || !candidateStarts(inputs.service, inputs.office, input.now).includes(input.start)) {
      return { ok: false, reason: "invalid-slot", alternatives: [] };
    }
    const row = await this.rpc<{
      ok: boolean;
      reason?: "invalid-slot" | "unavailable" | "paused";
      hold_id?: string;
      resource_id?: string;
      expires_at?: string;
    }>("sched_place_hold", {
      p_service: input.serviceId,
      p_starts: new Date(input.start).toISOString(),
      p_session: input.sessionKey,
    });
    if (row.ok && row.hold_id && row.resource_id && row.expires_at) {
      return { ok: true, holdId: row.hold_id, resourceId: row.resource_id, start: input.start, expiresAt: Date.parse(row.expires_at) };
    }
    const later = computeSlots({ service: inputs.service, office: inputs.office, nowMs: input.now, busy: inputs.busy })
      .map((s) => s.start)
      .filter((s) => s > input.start);
    return { ok: false, reason: row.reason ?? "unavailable", alternatives: later.slice(0, 3) };
  }

  async confirm(input: {
    holdId: string;
    sessionKey: string;
    contact: Contact;
    idempotencyKey: string;
    now: number;
  }): Promise<ConfirmResult> {
    const c = input.contact;
    const row = await this.rpc<{ status: string; ref?: string; version?: number; starts_at?: string; resource_id?: string }>(
      "sched_confirm",
      {
        p_hold: input.holdId,
        p_session: input.sessionKey,
        p_key: input.idempotencyKey,
        p_contact: {
          first_name: c.firstName,
          last_name: c.lastName,
          phone: c.phone,
          email: c.email,
          language: c.language,
          sms_consent: c.smsConsent,
          verified_channel: c.verifiedChannel,
        },
        p_topic: c.topic,
      },
    );
    if (row.status === "confirmed" && row.ref && row.starts_at && row.resource_id) {
      return { status: "confirmed", ref: row.ref, version: row.version ?? 1, start: Date.parse(row.starts_at), resourceId: row.resource_id };
    }
    return { status: row.status as "expired" | "not-owner" | "unverified" | "paused" };
  }

  async reschedule(input: {
    ref: string;
    expectedVersion: number;
    holdId: string;
    sessionKey: string;
    idempotencyKey: string;
    now: number;
  }): Promise<ChangeResult> {
    const row = await this.rpc<{ status: string; ref?: string; version?: number; starts_at?: string; resource_id?: string }>(
      "sched_reschedule",
      {
        p_ref: input.ref,
        p_version: input.expectedVersion,
        p_hold: input.holdId,
        p_session: input.sessionKey,
        p_key: input.idempotencyKey,
      },
    );
    if (row.status === "moved" && row.ref && row.starts_at && row.resource_id && row.version) {
      return { status: "moved", ref: row.ref, version: row.version, start: Date.parse(row.starts_at), resourceId: row.resource_id };
    }
    return { status: row.status as "not-found" | "cancelled" | "stale" | "expired" | "not-owner" };
  }

  async cancel(input: { ref: string; expectedVersion: number; idempotencyKey: string; now: number }): Promise<CancelResult> {
    const row = await this.rpc<{ status: string; ref?: string; version?: number }>("sched_cancel", {
      p_ref: input.ref,
      p_version: input.expectedVersion,
      p_key: input.idempotencyKey,
    });
    if (row.status === "cancelled" && row.ref && row.version) {
      return { status: "cancelled", ref: row.ref, version: row.version };
    }
    return { status: row.status as "not-found" | "stale" };
  }

  async requestCallback(input: CallbackInput): Promise<{ ref: string }> {
    try {
      return await this.rpc<{ ref: string }>("sched_request_callback", {
        p_first_name: input.firstName,
        p_phone: input.phone,
        p_language: input.language,
        p_topic: input.topic,
        p_key: input.idempotencyKey,
      });
    } catch {
      throw new CallbackStorageError();
    }
  }

  async lookup(ref: string): Promise<AppointmentView | null> {
    const row = await this.rpc<{ found: boolean; ref?: string; status?: "confirmed" | "cancelled"; version?: number; starts_at?: string }>(
      "sched_get_appointment",
      { p_ref: ref },
    );
    if (!row.found || !row.ref || !row.status || !row.version || !row.starts_at) return null;
    return { ref: row.ref, status: row.status, version: row.version, start: Date.parse(row.starts_at) };
  }

  // The database clock decides what is due and when a lease ends; `now` is not sent.
  async claimJobs(input: { now: number; limit?: number; ref?: string }): Promise<OutboundNotice[]> {
    const rows = await this.rpc<
      Array<{
        job_id: string;
        kind: JobKind;
        channel: "email" | "sms";
        ref: string;
        version: number;
        starts_at: string;
        duration_min: number;
        first_name: string;
        email: string;
        language: Language;
        attempt: number;
        queued_at: string;
      }>
    >("sched_claim_jobs", { p_limit: input.limit ?? 20, p_ref: input.ref ?? null });
    return rows.map((row) => ({
      jobId: row.job_id,
      kind: row.kind,
      channel: row.channel,
      ref: row.ref,
      version: row.version,
      start: Date.parse(row.starts_at),
      durationMin: row.duration_min,
      firstName: row.first_name,
      email: row.email,
      language: row.language,
      attempt: row.attempt,
      queuedAt: Date.parse(row.queued_at),
    }));
  }

  // ---- the staff desk --------------------------------------------------------

  async deskOverview(input: { now: number; days?: number }): Promise<DeskOverview> {
    const row = await this.rpc<{
      now: string;
      appointments: Array<{
        ref: string;
        status: "confirmed" | "cancelled";
        version: number;
        starts_at: string;
        resource_id?: string | null;
        topic: Topic;
        first_name: string;
        last_name: string;
        phone: string;
        email: string;
        language: Language;
        created_at: string;
        updated_at: string;
      }>;
      callbacks: Array<{ ref: string; first_name: string; phone: string; language: Language; topic: Topic; status: CallbackStatus; owner: string | null; created_at: string }>;
      failed_notices: Array<{ ref: string; kind: JobKind; first_name: string; phone: string; starts_at: string }>;
      office_failed: number;
      resources: Array<{ id: string; name: string; active: boolean; sync_state: "ok" | "stale" }>;
      blocks: Array<{ id: string; resource_id: string; from: string; to: string; note: string | null }>;
      closures: Array<{ date: string; reason: string | null }>;
    }>("sched_desk_overview", { p_days: input.days ?? 14 });
    // The office's hours and the shape of a call, read from the database so the desk draws the real calendar.
    const inputs = await this.inputs(INITIAL_CALL.id, input.now);
    const service = inputs?.service ?? INITIAL_CALL;
    const office = inputs?.office ?? OFFICE;
    return {
      now: Date.parse(row.now),
      calendar: {
        timeZone: office.timeZone,
        hours: office.hours,
        durationMin: service.durationMin,
        bufferAfterMin: service.bufferAfterMin,
        stepMin: service.stepMin,
      },
      appointments: row.appointments.map((a) => ({
        ref: a.ref,
        status: a.status,
        version: a.version,
        start: Date.parse(a.starts_at),
        resourceId: a.resource_id ?? null,
        topic: a.topic,
        firstName: a.first_name,
        lastName: a.last_name,
        phone: a.phone,
        email: a.email,
        language: a.language,
        createdAt: Date.parse(a.created_at),
        updatedAt: Date.parse(a.updated_at),
      })),
      callbacks: row.callbacks.map((k) => ({
        ref: k.ref,
        firstName: k.first_name,
        phone: k.phone,
        language: k.language,
        topic: k.topic,
        status: k.status,
        owner: k.owner,
        createdAt: Date.parse(k.created_at),
      })),
      failedNotices: row.failed_notices.map((f) => ({ ref: f.ref, kind: f.kind, firstName: f.first_name, phone: f.phone, start: Date.parse(f.starts_at) })),
      officeFailed: Number(row.office_failed) || 0,
      resources: row.resources.map((r) => ({ id: r.id, name: r.name, active: r.active, syncState: r.sync_state })),
      blocks: row.blocks.map((b) => ({ id: b.id, resourceId: b.resource_id, start: Date.parse(b.from), end: Date.parse(b.to), note: b.note })),
      closures: row.closures,
    };
  }

  async deskCallback(input: { ref: string; action: "take" | "done" | "reopen"; actor: string; now: number }): Promise<DeskCallbackResult> {
    const row = await this.rpc<{ ok: boolean; status?: CallbackStatus; owner?: string | null; reason?: string }>("sched_desk_callback", {
      p_ref: input.ref,
      p_action: input.action,
      p_actor: input.actor,
    });
    if (row.ok && row.status) return { ok: true, status: row.status, owner: row.owner ?? null };
    return { ok: false, reason: row.reason === "not-found" ? "not-found" : "invalid" };
  }

  async deskBlock(input: { resourceId: string; start: number; end: number; note?: string; actor: string; now: number }): Promise<DeskBlockResult> {
    const row = await this.rpc<{ ok: boolean; id?: string; reason?: "invalid" | "not-found" | "has-booking" | "held" | "no-actor"; refs?: string[] }>(
      "sched_desk_block",
      {
        p_resource: input.resourceId,
        p_from: new Date(input.start).toISOString(),
        p_to: new Date(input.end).toISOString(),
        p_note: input.note ?? null,
        p_actor: input.actor,
      },
    );
    if (row.ok && row.id) return { ok: true, id: row.id };
    const reason = row.reason === "not-found" || row.reason === "has-booking" || row.reason === "held" ? row.reason : "invalid";
    return { ok: false, reason, refs: row.refs };
  }

  async deskUnblock(input: { id: string; actor: string; now: number }): Promise<{ ok: boolean }> {
    const row = await this.rpc<{ ok: boolean }>("sched_desk_unblock", { p_id: input.id, p_actor: input.actor });
    return { ok: row.ok === true };
  }

  async deskClosure(input: { date: string; reason?: string; remove?: boolean; actor: string; now: number }): Promise<DeskClosureResult> {
    const row = await this.rpc<{ ok: boolean; booked?: string[]; reason?: string }>("sched_desk_closure", {
      p_date: input.date,
      p_reason: input.reason ?? null,
      p_actor: input.actor,
      p_remove: input.remove === true,
    });
    if (row.ok) return { ok: true, booked: row.booked ?? [] };
    return { ok: false, reason: row.reason === "not-found" ? "not-found" : "invalid" };
  }

  // ---- what became of a call, and the funnel (0011) ---------------------------

  // The database clock decides the office day; `now` is not sent.
  async bookingStarted(input: { sessionKey: string; topic: Topic; now: number }): Promise<void> {
    await this.rpc<{ ok: boolean }>("sched_booking_started", { p_session: input.sessionKey, p_topic: input.topic });
  }

  async deskPastCalls(input: { now: number; days?: number }): Promise<DeskPastCall[]> {
    const rows = await this.rpc<
      Array<{ ref: string; starts_at: string; topic: Topic; first_name: string; last_name: string; outcome: string | null; outcome_by: string | null; outcome_at: string | null }>
    >("sched_desk_past_calls", { p_days: input.days ?? 30 });
    return rows.map((row) => ({
      ref: row.ref,
      start: Date.parse(row.starts_at),
      topic: row.topic,
      firstName: row.first_name,
      lastName: row.last_name,
      outcome: OUTCOMES.includes(row.outcome as CallOutcome) ? (row.outcome as CallOutcome) : null,
      outcomeBy: row.outcome_by ?? null,
      outcomeAt: row.outcome_at ? Date.parse(row.outcome_at) : null,
    }));
  }

  async deskOutcome(input: { ref: string; outcome: CallOutcome | "clear"; actor: string; now: number }): Promise<DeskOutcomeResult> {
    const row = await this.rpc<{ ok: boolean; outcome?: string | null; reason?: string }>("sched_desk_outcome", {
      p_ref: input.ref,
      p_outcome: input.outcome,
      p_actor: input.actor,
    });
    if (row.ok) return { ok: true, outcome: OUTCOMES.includes(row.outcome as CallOutcome) ? (row.outcome as CallOutcome) : null };
    const reason = row.reason === "not-found" || row.reason === "cancelled" || row.reason === "not-yet" ? row.reason : "invalid";
    return { ok: false, reason };
  }

  async deskInsights(input: { now: number; months?: number }): Promise<DeskInsights> {
    const row = await this.rpc<{
      now: string;
      months: Array<{ month: string; unmarked: number; topics: Record<string, { started?: number; confirmed?: number; attended?: number; engaged?: number; pending?: number }> }>;
    }>("sched_desk_insights", { p_months: input.months ?? 6 });
    const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
    return {
      now: Date.parse(row.now),
      months: row.months
        .filter((m) => /^\d{4}-\d{2}$/.test(m.month))
        .map((m) => ({
          month: m.month,
          // A topic the database did not mention had nothing that month. One it should not know is ignored.
          counts: Object.fromEntries(
            TOPICS.map((t) => {
              const c = m.topics?.[t] ?? {};
              return [t, [count(c.started), count(c.confirmed), count(c.attended), count(c.engaged)] as FunnelCounts];
            }),
          ) as Record<Topic, FunnelCounts>,
          pending: Object.fromEntries(TOPICS.map((t) => [t, count(m.topics?.[t]?.pending)])) as Record<Topic, number>,
          unmarked: count(Number(m.unmarked)),
        })),
    };
  }

  // The database clock decides the window; `now` is not sent.
  async rateHit(input: { bucket: string; limit: number; windowSec: number; now: number }): Promise<boolean> {
    const row = await this.rpc<{ allowed: boolean }>("sched_rate_hit", {
      p_bucket: input.bucket,
      p_limit: input.limit,
      p_window_seconds: input.windowSec,
    });
    return row.allowed === true;
  }

  async claimOfficeNotices(input: { now: number; limit?: number }): Promise<OfficeNotice[]> {
    const rows = await this.rpc<
      Array<{
        id: string;
        kind: OfficeNoticeKind;
        ref: string;
        first_name: string;
        last_name?: string | null;
        phone: string;
        email?: string | null;
        language: Language;
        topic: Topic;
        starts_at?: string | null;
        prior_starts_at?: string | null;
        attempt: number;
        created_at: string;
      }>
    >("sched_claim_office_notices", { p_limit: input.limit ?? 20 });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      ref: row.ref,
      firstName: row.first_name,
      lastName: row.last_name ?? undefined,
      phone: row.phone,
      email: row.email ?? undefined,
      language: row.language,
      topic: row.topic,
      start: row.starts_at ? Date.parse(row.starts_at) : undefined,
      priorStart: row.prior_starts_at ? Date.parse(row.prior_starts_at) : undefined,
      attempt: row.attempt,
      createdAt: Date.parse(row.created_at),
    }));
  }

  async finishOfficeNotice(input: { id: string; ok: boolean; detail?: string; now: number }): Promise<OfficeFinishStatus> {
    const row = await this.rpc<{ status: OfficeFinishStatus }>("sched_finish_office_notice", {
      p_id: input.id,
      p_ok: input.ok,
      p_detail: input.detail ?? null,
    });
    return row.status;
  }

  async finishJob(input: { jobId: string; ok: boolean; detail?: string; now: number }): Promise<FinishStatus> {
    const row = await this.rpc<{ status: FinishStatus }>("sched_finish_job", {
      p_job: input.jobId,
      p_ok: input.ok,
      p_detail: input.detail ?? null,
    });
    return row.status;
  }
}
