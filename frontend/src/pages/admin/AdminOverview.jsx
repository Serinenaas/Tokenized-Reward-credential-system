import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Users, UserCog, CalendarDays, CheckCircle2, Coins, Gift, Clock } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { Avatar, ErrorState, Loader, PageHeader, StatCard } from "../../components/ui";
import { CATEGORY_LABEL, fmtNum, fullName, timeAgo } from "../../utils/format";

const PIE = ["#2848d6", "#7c3aed", "#059669", "#f59e0b", "#0891b2", "#9aa3b8"];

export default function AdminOverview() {
  const { data, loading, error, reload } = useApi("/admin/overview");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const t = data.totals;
  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Participation, points and rewards across the university." actions={t.pendingParticipations > 0 && <Link to="/admin/verification" className="btn-primary"><Clock className="h-4 w-4" /> {t.pendingParticipations} awaiting verification</Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Users} label="Students" value={fmtNum(t.students)} />
        <StatCard icon={UserCog} label="Organizers" value={fmtNum(t.organizers)} tone="violet" />
        <StatCard icon={CalendarDays} label="Events" value={fmtNum(t.events)} tone="navy" />
        <StatCard icon={CheckCircle2} label="Verified participations" value={fmtNum(t.verifiedParticipations)} tone="emerald" />
        <StatCard icon={Coins} label="Points distributed" value={fmtNum(t.pointsDistributed)} tone="amber" hint={data.onChainTotals ? "Read from the contract" : "From the database"} />
        <StatCard icon={Gift} label="Rewards redeemed" value={fmtNum(t.rewardsRedeemed)} tone="rose" hint={t.pointsRedeemed !== null ? `${fmtNum(t.pointsRedeemed)} points spent` : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold">Points awarded and redeemed</h2>
          <p className="text-sm text-mist-500">Confirmed blockchain transactions, last six months</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer>
              <AreaChart data={data.monthly} margin={{ left: -12 }}>
                <defs>
                  <linearGradient id="aw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2848d6" stopOpacity={0.35} /><stop offset="1" stopColor="#2848d6" stopOpacity={0} /></linearGradient>
                  <linearGradient id="rd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c3aed" stopOpacity={0.3} /><stop offset="1" stopColor="#7c3aed" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e7f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="awarded" name="Points awarded" stroke="#2848d6" strokeWidth={2.5} fill="url(#aw)" />
                <Area type="monotone" dataKey="redeemed" name="Points redeemed" stroke="#7c3aed" strokeWidth={2.5} fill="url(#rd)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Rewarded activities by type</h2>
          {data.categories.length ? (
            <div className="mt-2 h-72">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={data.categories.map((c) => ({ ...c, name: CATEGORY_LABEL[c.category] }))} dataKey="count" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>
                    {data.categories.map((c, i) => <Cell key={c.category} fill={PIE[i % PIE.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="mt-6 text-sm text-mist-500">No rewarded participations yet.</p>}
        </section>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Student participation</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer>
              <BarChart data={data.monthly} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e7f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "#f1f3f8" }} contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} />
                <Bar dataKey="participations" name="Requests" fill="#c2cffd" radius={[6, 6, 0, 0]} />
                <Bar dataKey="verified" name="Verified" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Top students</h2>
          <ol className="mt-3 space-y-3">
            {data.topStudents.map((s, i) => (
              <li key={s.id}>
                <Link to={`/admin/students/${s.id}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-mist-50">
                  <span className="w-5 text-center font-display font-bold text-mist-400">{i + 1}</span>
                  <Avatar user={s} size="h-8 w-8" />
                  <span className="flex-1 truncate text-sm font-medium text-navy-900">{fullName(s)}</span>
                  <span className="font-display text-sm font-bold">{s.pointsBalance} pts</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <ul className="mt-3 space-y-3">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-royal-500" />
                <div><p className="text-mist-700">{a.message}</p><p className="text-xs text-mist-400">{timeAgo(a.createdAt)}</p></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
