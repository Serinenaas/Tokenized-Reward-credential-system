import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, Users, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { Avatar, EmptyState, ErrorState, Loader, PageHeader, StatCard } from "../../components/ui";
import { eventPhase, fmtDate, fullName, timeAgo } from "../../utils/format";

export default function OrganizerOverview() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi("/organizers/me/overview");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { totals } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good to see you, ${user.firstName}`}
        description="Review participation requests for your events. Points are set by the administration and awarded on-chain when you verify."
        actions={totals.pending > 0 && <Link to="/organizer/participants?status=PENDING" className="btn-primary">Review {totals.pending} pending</Link>}
      />
      {(!data.onChainAuthorized || !data.canVerify) && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          {!data.canVerify ? "Your verification permission is disabled. Contact the administrator." : "Your wallet is not authorized on the smart contract, so rewards cannot be submitted. Ask the administrator to enable it."}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={CalendarDays} label="Assigned events" value={totals.events} />
        <StatCard icon={Users} label="Total participants" value={totals.participants} tone="violet" />
        <StatCard icon={Clock} label="Pending verification" value={totals.pending} tone="amber" />
        <StatCard icon={CheckCircle2} label="Verified" value={totals.verified} tone="emerald" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <h2 className="text-lg font-semibold">Requests by event</h2>
          {data.perEvent.length ? (
            <div className="mt-4 h-72">
              <ResponsiveContainer>
                <BarChart data={data.perEvent} margin={{ left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3e7f0" vertical={false} />
                  <XAxis dataKey="event" tick={{ fontSize: 11, fill: "#6b7489" }} tickLine={false} axisLine={false} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "#f1f3f8" }} contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="VERIFIED" name="Verified" stackId="a" fill="#059669" />
                  <Bar dataKey="PENDING" name="Pending" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="REJECTED" name="Rejected" stackId="a" fill="#cdd3e1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={CalendarDays} title="No events assigned" message="The administrator assigns events to organizers." />
          )}
        </section>
        <section className="card p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold">Recently verified</h2>
          {data.recentVerified.length ? (
            <ul className="mt-3 divide-y divide-mist-100">
              {data.recentVerified.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <Avatar user={p.student} size="h-8 w-8" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900">{fullName(p.student)}</p>
                    <p className="truncate text-xs text-mist-500">{p.event.title}</p>
                  </div>
                  <span className="text-xs text-mist-400">{timeAgo(p.verifiedAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-mist-500">Nothing verified yet.</p>
          )}
        </section>
      </div>
      <section className="card p-5">
        <h2 className="text-lg font-semibold">Your events</h2>
        <div className="mt-3 divide-y divide-mist-100">
          {data.events.map((e) => (
            <Link key={e.id} to={`/organizer/events/${e.id}`} className="flex items-center justify-between gap-4 py-3 hover:bg-mist-50">
              <div>
                <p className="font-medium text-navy-900">{e.title}</p>
                <p className="text-xs text-mist-500">{fmtDate(e.startDate)}, {eventPhase(e).toLowerCase()}</p>
              </div>
              <span className="text-sm text-mist-600">{e._count.participations} registered</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
