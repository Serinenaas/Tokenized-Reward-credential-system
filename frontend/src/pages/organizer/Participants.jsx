import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, X, RotateCw, ClipboardCheck, ExternalLink, Send } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { Avatar, EmptyState, ErrorState, Field, Hash, Loader, Modal, PageHeader, Pagination, SearchInput, Spinner, StatusPill, Tabs } from "../../components/ui";
import { fmtDate, fullName } from "../../utils/format";

/**
 * Participation verification. Used by organizers (their events only — enforced
 * by the API) and by the admin ("Verification" page).
 */
export default function Participants({ admin = false }) {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(params.get("status") || "PENDING");
  const [eventId, setEventId] = useState(params.get("eventId") || "");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  useEffect(() => setPage(1), [status, eventId, q]);
  useEffect(() => {
    const p = {};
    if (status) p.status = status;
    if (eventId) p.eventId = eventId;
    setParams(p, { replace: true });
  }, [status, eventId, setParams]);

  const qs = new URLSearchParams({ page, pageSize: 20 });
  if (status && status !== "ALL") qs.set("status", status);
  if (eventId) qs.set("eventId", eventId);
  if (q) qs.set("search", q);
  const { data, loading, error, reload } = useApi(`/participations?${qs}`);
  const events = useApi(admin ? "/events?status=ALL&pageSize=100" : "/events?mine=true&status=ALL&pageSize=100");

  const [dialog, setDialog] = useState(null); // { mode: 'approve'|'reject', p }
  const [notes, setNotes] = useState("");
  const [processNow, setProcessNow] = useState(true);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);

  const openDialog = (mode, p) => {
    setDialog({ mode, p });
    setNotes("");
    setProcessNow(true);
    setErr(null);
  };

  const confirm = async () => {
    const { mode, p } = dialog;
    if (mode === "reject" && notes.trim().length < 3) return setErr("Give a short reason so the student knows what to fix");
    setBusy(p.id);
    try {
      if (mode === "approve") {
        const r = await api.post(`/participations/${p.id}/approve`, { notes: notes || null, processReward: processNow });
        toast.success(processNow ? `Verified. ${r.event?.points ?? p.event.points} points awarded on-chain to ${p.student.firstName}` : "Attendance confirmed");
      } else {
        await api.post(`/participations/${p.id}/reject`, { notes });
        toast.success("Request rejected");
      }
      setDialog(null);
    } catch (e) {
      setErr(e.message);
      toast.error(e.message);
    } finally {
      setBusy(null);
      reload({ silent: true });
    }
  };

  const submitReward = async (p) => {
    setBusy(p.id);
    try {
      await api.post(`/participations/${p.id}/process-reward`);
      toast.success(`${p.event.points} points awarded to ${p.student.firstName}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
      reload({ silent: true });
    }
  };

  return (
    <div>
      <PageHeader
        title={admin ? "Participation verification" : "Participants"}
        description="Confirm attendance and submit verified participation for on-chain reward processing. Points come from the event definition."
        actions={
          <>
            <select className="input w-56" value={eventId} onChange={(e) => setEventId(e.target.value)} aria-label="Filter by event">
              <option value="">All {admin ? "" : "my "}events</option>
              {events.data?.items?.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
            <SearchInput value={search} onChange={setSearch} placeholder="Search students" className="w-56" />
          </>
        }
      />
      <Tabs
        value={status}
        onChange={setStatus}
        tabs={[{ value: "PENDING", label: "Pending" }, { value: "VERIFIED", label: "Verified" }, { value: "REJECTED", label: "Rejected" }, { value: "ALL", label: "All" }]}
      />
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={ClipboardCheck} title={status === "PENDING" ? "No requests waiting" : "Nothing to show"} message={status === "PENDING" ? "New participation requests will appear here." : "Try another filter."} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px]">
                <thead className="border-b border-mist-200 bg-mist-50">
                  <tr><th className="table-head">Student</th><th className="table-head">Event</th><th className="table-head">Evidence</th><th className="table-head">Status</th><th className="table-head">Reward</th><th className="table-head text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-mist-50/60">
                      <td className="table-cell">
                        <div className="flex items-center gap-3">
                          <Avatar user={p.student} size="h-8 w-8" />
                          <div><p className="font-medium text-navy-900">{fullName(p.student)}</p><p className="text-xs text-mist-500">{p.student.studentNumber || p.student.email}</p></div>
                        </div>
                      </td>
                      <td className="table-cell"><p className="font-medium text-navy-900">{p.event.title}</p><p className="text-xs text-mist-500">{p.event.points} pts, requested {fmtDate(p.createdAt)}</p></td>
                      <td className="table-cell max-w-[220px]">
                        {p.evidence ? <p className="line-clamp-2 text-xs">{p.evidence}</p> : <span className="text-xs text-mist-400">No note</span>}
                        {p.evidenceUrl && <a href={p.evidenceUrl} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-royal-600 hover:underline">Open link <ExternalLink className="h-3 w-3" /></a>}
                        {p.verificationNotes && <p className="mt-1 text-xs italic text-mist-500">Note: {p.verificationNotes}</p>}
                      </td>
                      <td className="table-cell"><StatusPill status={p.status} /></td>
                      <td className="table-cell">
                        <StatusPill status={p.rewardStatus} />
                        {p.transactions?.[0]?.txHash && <div className="mt-1"><Hash value={p.transactions[0].txHash} n={4} /></div>}
                        {p.rewardStatus === "FAILED" && p.rewardError && <p className="mt-1 max-w-[180px] text-xs text-red-600">{p.rewardError}</p>}
                      </td>
                      <td className="table-cell">
                        <div className="flex justify-end gap-1.5">
                          {p.status === "PENDING" && (
                            <>
                              <button className="btn-success btn-sm" onClick={() => openDialog("approve", p)} disabled={busy === p.id}><Check className="h-3.5 w-3.5" /> Verify</button>
                              <button className="btn-danger btn-sm" onClick={() => openDialog("reject", p)} disabled={busy === p.id}><X className="h-3.5 w-3.5" /> Reject</button>
                            </>
                          )}
                          {p.status === "VERIFIED" && p.rewardStatus === "NOT_SUBMITTED" && (
                            <button className="btn-primary btn-sm" onClick={() => submitReward(p)} disabled={busy === p.id}>{busy === p.id ? <Spinner /> : <Send className="h-3.5 w-3.5" />} Submit for reward</button>
                          )}
                          {p.status === "VERIFIED" && p.rewardStatus === "FAILED" && (
                            <button className="btn-secondary btn-sm" onClick={() => submitReward(p)} disabled={busy === p.id}>{busy === p.id ? <Spinner /> : <RotateCw className="h-3.5 w-3.5" />} Retry reward</button>
                          )}
                          {p.status === "REJECTED" && <span className="text-xs text-mist-400">Rejected {fmtDate(p.verifiedAt)}</span>}
                          {p.rewardStatus === "AWARDED" && <span className="text-xs text-emerald-700">+{p.pointsAwarded} pts</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={Boolean(dialog)}
        onClose={() => !busy && setDialog(null)}
        title={dialog?.mode === "approve" ? "Verify participation" : "Reject request"}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDialog(null)} disabled={Boolean(busy)}>Cancel</button>
            {dialog?.mode === "approve" ? (
              <button className="btn-success" onClick={confirm} disabled={Boolean(busy)}>{busy && <Spinner />} {busy && processNow ? "Writing to the blockchain…" : processNow ? "Verify and award points" : "Confirm attendance"}</button>
            ) : (
              <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={confirm} disabled={Boolean(busy)}>{busy && <Spinner />} Reject request</button>
            )}
          </>
        }
      >
        {dialog && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-mist-50 p-3">
              <Avatar user={dialog.p.student} />
              <div className="text-sm"><p className="font-semibold text-navy-900">{fullName(dialog.p.student)}</p><p className="text-mist-500">{dialog.p.event.title}</p></div>
            </div>
            {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
            <Field label={dialog.mode === "approve" ? "Verification note (optional)" : "Reason for rejection"} htmlFor="vn">
              <textarea id="vn" className="input min-h-20" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={dialog.mode === "approve" ? "e.g. Signed in at the door" : "e.g. Not on the attendance sheet"} />
            </Field>
            {dialog.mode === "approve" && (
              <label className="flex items-start gap-3 rounded-xl border border-mist-200 p-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-royal-600" checked={processNow} onChange={(e) => setProcessNow(e.target.checked)} />
                <span>
                  <span className="font-semibold text-navy-900">Submit for reward processing now</span>
                  <span className="block text-mist-500">Awards {dialog.p.event.points} points{dialog.p.event.badge ? ` and the "${dialog.p.event.badge.name}" badge` : ""} through the smart contract and issues a credential.</span>
                </span>
              </label>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
