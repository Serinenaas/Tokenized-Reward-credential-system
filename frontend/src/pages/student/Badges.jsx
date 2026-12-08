import { useState } from "react";
import { useApi } from "../../hooks/useApi";
import { ErrorState, Loader, Modal, PageHeader, Tabs } from "../../components/ui";
import BadgeMedal from "../../components/BadgeMedal";
import { fmtDate } from "../../utils/format";

const CAT = { PARTICIPATION: "Participation", SKILL: "Skills", ACHIEVEMENT: "Achievements", EXCELLENCE: "Excellence" };

export default function Badges() {
  const { data, loading, error, reload } = useApi("/students/me/badges");
  const [filter, setFilter] = useState("ALL");
  const [open, setOpen] = useState(null);
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const earned = data.filter((b) => b.earned).length;
  const shown = data.filter((b) => (filter === "ALL" ? true : filter === "EARNED" ? b.earned : filter === "LOCKED" ? !b.earned : b.category === filter));
  const pct = data.length ? Math.round((earned / data.length) * 100) : 0;

  return (
    <div>
      <PageHeader title="Badge collection" description={`You have unlocked ${earned} of ${data.length} badges.`} />
      <div className="card mb-6 p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-navy-900">Collection progress</span>
          <span className="font-display font-bold text-royal-600">{pct}%</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-mist-200">
          <div className="h-full rounded-full bg-gradient-to-r from-royal-600 via-violet-600 to-emerald-500 transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <Tabs
        value={filter}
        onChange={setFilter}
        tabs={[{ value: "ALL", label: "All", count: data.length }, { value: "EARNED", label: "Earned", count: earned }, { value: "LOCKED", label: "Locked", count: data.length - earned }, ...Object.entries(CAT).map(([value, label]) => ({ value, label }))]}
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((b) => (
          <button key={b.id} onClick={() => setOpen(b)} className={`card flex flex-col items-center p-5 text-center transition hover:border-royal-200 ${b.earned ? "" : "bg-mist-50"}`}>
            <BadgeMedal badge={b} locked={!b.earned} size={88} />
            <p className={`mt-3 font-display font-bold leading-tight ${b.earned ? "text-navy-900" : "text-mist-500"}`}>{b.name}</p>
            <p className="mt-1 text-xs text-mist-500">{b.earned ? `Unlocked ${fmtDate(b.awardedAt)}` : CAT[b.category]}</p>
          </button>
        ))}
      </div>
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.name || ""} size="max-w-md">
        {open && (
          <div className="text-center">
            <div className="flex justify-center">
              <BadgeMedal badge={open} locked={!open.earned} size={120} />
            </div>
            <p className="mt-4 text-sm text-mist-600">{open.description}</p>
            <div className="mt-5 rounded-xl bg-mist-50 p-4 text-left text-sm">
              <p className="font-semibold text-navy-900">How to earn it</p>
              <p className="mt-1 text-mist-600">{open.requirement}</p>
              {open.events?.length > 0 && <p className="mt-2 text-mist-600">Available through: {open.events.map((e) => `${e.title} (+${e.points} pts)`).join(", ")}</p>}
            </div>
            <p className={`mt-4 text-sm font-semibold ${open.earned ? "text-emerald-600" : "text-mist-500"}`}>{open.earned ? `Unlocked on ${fmtDate(open.awardedAt)}` : "Not unlocked yet"}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
