import { useState } from "react";
import toast from "react-hot-toast";
import { CalendarDays, MapPin, Users, Sparkles } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { EmptyState, ErrorState, Field, Loader, Modal, PageHeader, SearchInput, Spinner, StatusPill, Tabs } from "../../components/ui";
import EventCover from "../../components/EventCover";
import BadgeMedal from "../../components/BadgeMedal";
import { CATEGORY_LABEL, eventPhase, fmtDate } from "../../utils/format";

const CATS = ["ALL", "HACKATHON", "WORKSHOP", "TRAINING", "COMPETITION", "SEMINAR"];

function ParticipationState({ p }) {
  if (!p) return null;
  if (p.status === "VERIFIED" && p.rewardStatus === "AWARDED") return <StatusPill status="AWARDED" label="Points awarded" />;
  if (p.status === "VERIFIED") return <StatusPill status="VERIFIED" label="Verified" />;
  if (p.status === "PENDING") return <StatusPill status="PENDING" label="Awaiting verification" />;
  return <StatusPill status="REJECTED" label="Rejected" />;
}

export default function StudentEvents() {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("ALL");
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/events?pageSize=100${q ? `&search=${encodeURIComponent(q)}` : ""}${cat !== "ALL" ? `&category=${cat}` : ""}`);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ evidence: "", evidenceUrl: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const open = (e) => {
    setTarget(e);
    setForm({ evidence: "", evidenceUrl: "" });
    setErr(null);
  };

  const submit = async () => {
    if (form.evidenceUrl && !/^https?:\/\//.test(form.evidenceUrl)) return setErr("Evidence link must start with http:// or https://");
    setBusy(true);
    try {
      await api.post("/participations", { eventId: target.id, evidence: form.evidence || null, evidenceUrl: form.evidenceUrl || null });
      toast.success(`Request sent for ${target.title}`);
      setTarget(null);
      reload({ silent: true });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (e) => {
    try {
      await api.delete(`/participations/${e.myParticipation.id}`);
      toast.success("Request cancelled");
      reload({ silent: true });
    } catch (x) {
      toast.error(x.message);
    }
  };

  return (
    <div>
      <PageHeader title="Events" description="Register for university activities. Points are awarded once an organizer verifies that you took part." actions={<SearchInput value={search} onChange={setSearch} placeholder="Search events" className="w-64" />} />
      <Tabs tabs={CATS.map((c) => ({ value: c, label: c === "ALL" ? "All" : CATEGORY_LABEL[c] }))} value={cat} onChange={setCat} />

      {loading ? (
        <Loader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data.items.length ? (
        <div className="card">
          <EmptyState icon={CalendarDays} title="No events match" message="Try another category or clear the search." />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((e) => {
            const p = e.myParticipation;
            const full = e.capacity && e.participantCount >= e.capacity;
            return (
              <article key={e.id} className="card flex flex-col overflow-hidden">
                <div className="relative">
                  <EventCover event={e} />
                  <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 font-display text-sm font-bold text-navy-900 shadow-card">+{e.points} pts</span>
                  <span className="absolute bottom-3 left-3 rounded-full bg-navy-950/60 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">{eventPhase(e)}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-semibold text-violet-600">{CATEGORY_LABEL[e.category]}</p>
                  <h3 className="mt-1 text-lg font-bold leading-snug">{e.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-mist-600">{e.description}</p>
                  <ul className="mt-4 space-y-1.5 text-sm text-mist-600">
                    <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-mist-400" /> {fmtDate(e.startDate)}{fmtDate(e.endDate) !== fmtDate(e.startDate) && ` – ${fmtDate(e.endDate)}`}</li>
                    {e.location && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-mist-400" /> {e.location}</li>}
                    <li className="flex items-center gap-2"><Users className="h-4 w-4 text-mist-400" /> {e.organizers.map((o) => `${o.firstName} ${o.lastName}`).join(", ") || "Organizer to be assigned"}</li>
                  </ul>
                  {e.badge && (
                    <div className="mt-4 flex items-center gap-3 rounded-xl bg-mist-50 p-2.5">
                      <BadgeMedal badge={e.badge} size={36} />
                      <p className="text-xs text-mist-600">Earns the <span className="font-semibold text-navy-900">{e.badge.name}</span> badge</p>
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                    {p ? <ParticipationState p={p} /> : <span className="text-xs text-mist-500">{e.capacity ? `${e.participantCount}/${e.capacity} registered` : `${e.participantCount} registered`}</span>}
                    {!p && (
                      <button className="btn-primary btn-sm" disabled={full} onClick={() => open(e)}>
                        {full ? "Event full" : "Request participation"}
                      </button>
                    )}
                    {p?.status === "PENDING" && (
                      <button className="btn-ghost btn-sm" onClick={() => cancel(e)}>
                        Cancel request
                      </button>
                    )}
                    {p?.status === "REJECTED" && (
                      <button className="btn-secondary btn-sm" onClick={() => open(e)} title={p.verificationNotes || ""}>
                        Resubmit
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? `Request participation: ${target.title}` : ""}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setTarget(null)}>Cancel</button>
            <button className="btn-primary" onClick={submit} disabled={busy}>{busy && <Spinner />} Send request</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="flex items-center gap-2 rounded-xl bg-royal-50 p-3 text-sm text-royal-700">
            <Sparkles className="h-4 w-4 shrink-0" /> When an organizer verifies your attendance, {target?.points} points are written to your wallet on the blockchain.
          </p>
          {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          <Field label="Evidence or note for the organizer" hint="Optional — e.g. your team name or what you worked on" htmlFor="ev">
            <textarea id="ev" className="input min-h-24" maxLength={2000} value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} />
          </Field>
          <Field label="Evidence link" hint="Optional — repository, slides or certificate URL" htmlFor="evu">
            <input id="evu" className="input" placeholder="https://" value={form.evidenceUrl} onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
