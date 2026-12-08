import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, Award } from "lucide-react";
import api from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { Avatar, ErrorState, Field, Hash, Loader, Modal, Spinner, StatCard, StatusPill, Tabs } from "../../components/ui";
import BadgeMedal from "../../components/BadgeMedal";
import { fmtDate, fullName } from "../../utils/format";

export default function StudentDetail() {
  const { id } = useParams();
  const { data: s, loading, error, reload } = useApi(`/admin/students/${id}`);
  const badges = useApi("/badges");
  const [tab, setTab] = useState("participations");
  const [awardOpen, setAwardOpen] = useState(false);
  const [badgeId, setBadgeId] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const owned = new Set(s.badges.map((b) => b.badgeId));
  const award = async () => {
    if (!badgeId) return;
    setBusy(true);
    try {
      await api.post(`/admin/students/${id}/badges`, { badgeId });
      toast.success("Badge awarded and registered on-chain");
      setAwardOpen(false);
      setBadgeId("");
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/admin/students" className="inline-flex items-center gap-1.5 text-sm font-medium text-mist-600 hover:text-navy-900"><ArrowLeft className="h-4 w-4" /> All students</Link>
      <section className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar user={s} size="h-16 w-16" className="text-lg" />
        <div className="flex-1">
          <div className="flex items-center gap-2"><h1 className="text-2xl font-bold">{fullName(s)}</h1><StatusPill status={s.isActive ? "ACTIVE" : "INACTIVE"} label={s.isActive ? "Active" : "Deactivated"} /></div>
          <p className="text-sm text-mist-500">{s.email}, {s.studentNumber}{s.department ? `, ${s.department}` : ""}</p>
          <div className="mt-2 flex items-center gap-2 text-sm text-mist-500">Wallet <Hash value={s.walletAddress} n={10} /></div>
        </div>
        <button className="btn-primary" onClick={() => setAwardOpen(true)}><Award className="h-4 w-4" /> Award badge</button>
      </section>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="On-chain balance" value={s.onChain ? s.onChain.balance : `${s.pointsBalance}*`} hint={s.onChain ? `${s.onChain.earned} earned, ${s.onChain.spent} spent` : "*cached — chain offline"} tone="violet" />
        <StatCard label="Badges" value={s.badges.length} />
        <StatCard label="Participations" value={s.participations.length} tone="emerald" />
        <StatCard label="Redemptions" value={s.redemptions.length} tone="amber" />
      </div>
      {s.badges.length > 0 && (
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Badges</h2>
          <div className="mt-4 flex flex-wrap gap-5">
            {s.badges.map((b) => (
              <div key={b.id} className="flex w-24 flex-col items-center text-center"><BadgeMedal badge={b.badge} size={60} /><p className="mt-2 text-xs font-semibold leading-tight">{b.badge.name}</p><p className="text-[11px] text-mist-400">{fmtDate(b.awardedAt)}</p></div>
            ))}
          </div>
        </section>
      )}
      <section className="card overflow-hidden p-5">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "participations", label: "Participation history", count: s.participations.length }, { value: "redemptions", label: "Redemptions", count: s.redemptions.length }, { value: "credentials", label: "Credentials", count: s.credentials.length }]} />
        <div className="overflow-x-auto">
          {tab === "participations" && (
            <table className="w-full min-w-[600px]"><thead className="border-b border-mist-200"><tr><th className="table-head">Event</th><th className="table-head">Requested</th><th className="table-head">Verification</th><th className="table-head">Reward</th><th className="table-head">Points</th></tr></thead>
              <tbody className="divide-y divide-mist-100">{s.participations.map((p) => <tr key={p.id}><td className="table-cell font-medium text-navy-900">{p.event.title}</td><td className="table-cell">{fmtDate(p.createdAt)}</td><td className="table-cell"><StatusPill status={p.status} /></td><td className="table-cell"><StatusPill status={p.rewardStatus} /></td><td className="table-cell">{p.pointsAwarded || "—"}</td></tr>)}</tbody></table>
          )}
          {tab === "redemptions" && (
            <table className="w-full min-w-[600px]"><thead className="border-b border-mist-200"><tr><th className="table-head">Reward</th><th className="table-head">Points</th><th className="table-head">Date</th><th className="table-head">Status</th><th className="table-head">Transaction</th></tr></thead>
              <tbody className="divide-y divide-mist-100">{s.redemptions.map((r) => <tr key={r.id}><td className="table-cell font-medium text-navy-900">{r.reward.name}</td><td className="table-cell">-{r.pointsSpent}</td><td className="table-cell">{fmtDate(r.createdAt)}</td><td className="table-cell"><StatusPill status={r.status} /></td><td className="table-cell"><Hash value={r.txHash} /></td></tr>)}</tbody></table>
          )}
          {tab === "credentials" && (
            <table className="w-full min-w-[600px]"><thead className="border-b border-mist-200"><tr><th className="table-head">Credential</th><th className="table-head">Title</th><th className="table-head">Issued</th><th className="table-head">Status</th></tr></thead>
              <tbody className="divide-y divide-mist-100">{s.credentials.map((c) => <tr key={c.id}><td className="table-cell"><Link className="font-mono text-xs text-royal-600 hover:underline" to={`/verify/${c.credentialId}`} target="_blank">{c.credentialId}</Link></td><td className="table-cell">{c.title}</td><td className="table-cell">{fmtDate(c.issueDate)}</td><td className="table-cell"><StatusPill status={c.status} /></td></tr>)}</tbody></table>
          )}
        </div>
      </section>
      <Modal open={awardOpen} onClose={() => setAwardOpen(false)} title="Award a badge" footer={<><button className="btn-secondary" onClick={() => setAwardOpen(false)}>Cancel</button><button className="btn-primary" disabled={!badgeId || busy} onClick={award}>{busy && <Spinner />} Award badge</button></>}>
        <p className="mb-4 text-sm text-mist-600">Use this for achievements that are not tied to an event, such as a competition winner. The badge is registered on the blockchain with a verifiable credential (no points).</p>
        <Field label="Badge" htmlFor="ab">
          <select id="ab" className="input" value={badgeId} onChange={(e) => setBadgeId(e.target.value)}>
            <option value="">Select a badge</option>
            {badges.data?.filter((b) => !owned.has(b.id)).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
      </Modal>
    </div>
  );
}
