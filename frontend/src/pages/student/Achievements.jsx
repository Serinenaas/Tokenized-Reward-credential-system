import { Link } from "react-router-dom";
import { Trophy, ShieldCheck, Clock, XCircle } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { EmptyState, ErrorState, Loader, PageHeader, StatusPill, Hash } from "../../components/ui";
import BadgeMedal from "../../components/BadgeMedal";
import { CATEGORY_LABEL, fmtDate } from "../../utils/format";

function verification(p) {
  if (p.status === "REJECTED") return { icon: XCircle, text: "Rejected", cls: "text-red-600" };
  if (p.rewardStatus === "AWARDED") return { icon: ShieldCheck, text: "Verified on-chain", cls: "text-emerald-600" };
  if (p.status === "VERIFIED") return { icon: Clock, text: p.rewardStatus === "FAILED" ? "Reward pending retry" : "Verified, reward processing", cls: "text-royal-600" };
  return { icon: Clock, text: "Awaiting verification", cls: "text-amber-600" };
}

export default function Achievements() {
  const { data, loading, error, reload } = useApi("/students/me/achievements");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const earned = data.filter((p) => p.rewardStatus === "AWARDED");
  const inProgress = data.filter((p) => p.rewardStatus !== "AWARDED");

  const Item = ({ p }) => {
    const v = verification(p);
    return (
      <li className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <BadgeMedal badge={p.event.badge || { name: p.event.title, icon: "Award", color: "#2848d6" }} size={64} locked={p.rewardStatus !== "AWARDED"} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-violet-600">{CATEGORY_LABEL[p.event.category]}</p>
          <h3 className="text-lg font-bold leading-snug">{p.event.badge?.name || p.event.title}</h3>
          <p className="text-sm text-mist-600">{p.event.badge ? `${p.event.title}: ${p.event.badge.description}` : p.event.description.slice(0, 120)}</p>
          <p className={`mt-2 flex items-center gap-1.5 text-sm font-medium ${v.cls}`}>
            <v.icon className="h-4 w-4" /> {v.text}
            {p.status === "REJECTED" && p.verificationNotes && <span className="font-normal text-mist-500">: {p.verificationNotes}</span>}
          </p>
        </div>
        <div className="flex shrink-0 flex-row items-center gap-4 sm:flex-col sm:items-end sm:gap-1.5">
          <p className="font-display text-2xl font-bold text-navy-900">{p.rewardStatus === "AWARDED" ? `+${p.pointsAwarded}` : p.event.points}<span className="ml-1 text-sm font-medium text-mist-500">pts</span></p>
          <p className="text-xs text-mist-500">{p.rewardStatus === "AWARDED" ? `Earned ${fmtDate(p.verifiedAt)}` : `Requested ${fmtDate(p.createdAt)}`}</p>
          {p.credential?.txHash && <Hash value={p.credential.txHash} />}
        </div>
      </li>
    );
  };

  return (
    <div>
      <PageHeader title="My achievements" description="Every verified activity, with the points it earned and its record on the blockchain." />
      {!data.length ? (
        <div className="card">
          <EmptyState icon={Trophy} title="No achievements yet" message="Join a hackathon, workshop or training to earn your first one." action={<Link to="/student/events" className="btn-primary">Browse events</Link>} />
        </div>
      ) : (
        <div className="space-y-8">
          {earned.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-mist-600">Earned ({earned.length})</h2>
              <ul className="space-y-3">{earned.map((p) => <Item key={p.id} p={p} />)}</ul>
            </section>
          )}
          {inProgress.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-mist-600">In progress ({inProgress.length})</h2>
              <ul className="space-y-3">{inProgress.map((p) => <Item key={p.id} p={p} />)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
