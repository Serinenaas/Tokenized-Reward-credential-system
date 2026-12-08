import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, MapPin, Users } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { Avatar, EmptyState, ErrorState, Loader, StatCard, StatusPill } from "../../components/ui";
import EventCover from "../../components/EventCover";
import BadgeMedal from "../../components/BadgeMedal";
import { CATEGORY_LABEL, fmtDate, fullName } from "../../utils/format";

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const base = user.role === "ADMIN" ? "/admin" : "/organizer";
  const ev = useApi(`/events/${id}`);
  const parts = useApi(`/events/${id}/participants`);
  if (ev.loading) return <Loader />;
  if (ev.error) return <ErrorState error={ev.error} onRetry={ev.reload} />;
  const e = ev.data;

  return (
    <div className="space-y-6">
      <Link to={`${base}/events`} className="inline-flex items-center gap-1.5 text-sm font-medium text-mist-600 hover:text-navy-900"><ArrowLeft className="h-4 w-4" /> Back to events</Link>
      <section className="card overflow-hidden">
        <EventCover event={e} className="h-40" />
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-violet-600">{CATEGORY_LABEL[e.category]}</span>
            <StatusPill status={e.status} />
          </div>
          <h1 className="mt-1 text-2xl font-bold">{e.title}</h1>
          <p className="mt-2 max-w-3xl text-mist-600">{e.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-mist-600">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {fmtDate(e.startDate)} – {fmtDate(e.endDate)}</span>
            {e.location && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {e.location}</span>}
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {e.organizers.map(fullName).join(", ") || "No organizer assigned"}</span>
          </div>
          {e.badge && <div className="mt-4 flex items-center gap-3"><BadgeMedal badge={e.badge} size={40} /><span className="text-sm">Awards the <b>{e.badge.name}</b> badge</span></div>}
        </div>
      </section>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Points per participant" value={e.points} tone="violet" />
        <StatCard label="Registered" value={e.participantCount} hint={e.capacity ? `Capacity ${e.capacity}` : "No capacity limit"} />
        <StatCard label="Pending" value={e.stats.PENDING || 0} tone="amber" />
        <StatCard label="Verified" value={e.stats.VERIFIED || 0} tone="emerald" />
      </div>
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-5">
          <h2 className="text-lg font-semibold">Participants</h2>
          <Link to={`${base}/${user.role === "ADMIN" ? "verification" : "participants"}?eventId=${e.id}`} className="btn-primary btn-sm">Review requests</Link>
        </div>
        {parts.loading ? <Loader /> : !parts.data?.length ? (
          <EmptyState icon={Users} title="No registrations yet" message="Students who request participation will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-mist-200 bg-mist-50"><tr><th className="table-head">Student</th><th className="table-head">Requested</th><th className="table-head">Verification</th><th className="table-head">Reward</th></tr></thead>
              <tbody className="divide-y divide-mist-100">
                {parts.data.map((p) => (
                  <tr key={p.id}>
                    <td className="table-cell"><div className="flex items-center gap-3"><Avatar user={p.student} size="h-8 w-8" /><div><p className="font-medium text-navy-900">{fullName(p.student)}</p><p className="text-xs text-mist-500">{p.student.studentNumber}</p></div></div></td>
                    <td className="table-cell">{fmtDate(p.createdAt)}</td>
                    <td className="table-cell"><StatusPill status={p.status} /></td>
                    <td className="table-cell"><StatusPill status={p.rewardStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
