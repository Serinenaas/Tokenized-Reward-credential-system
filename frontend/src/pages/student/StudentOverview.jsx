import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Medal, Trophy, Gift, ShieldCheck, ArrowUpRight, ArrowDownLeft, Sparkles, CalendarDays } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { ErrorState, Loader, StatCard, EmptyState, StatusPill } from "../../components/ui";
import { CATEGORY_LABEL, fmtDate, fmtNum, timeAgo } from "../../utils/format";

function ProgressRing({ value, size = 132 }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className="-rotate-90" aria-hidden="true">
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
      <circle cx="60" cy="60" r={r} fill="none" stroke="url(#ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} style={{ transition: "stroke-dashoffset 1s ease" }} />
      <defs>
        <linearGradient id="ring" x1="0" x2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function StudentOverview() {
  const { data, loading, error, reload } = useApi("/students/me/overview");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { student, balance, totals, nextReward } = data;

  return (
    <div className="space-y-6">
      {/* Points ledger — the signature element of the student dashboard */}
      <section className="relative animate-rise overflow-hidden rounded-3xl bg-navy-900 p-6 text-white sm:p-8">
        <svg className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 opacity-25" viewBox="0 0 200 200" aria-hidden="true">
          {[95, 75, 55].map((r, i) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={i === 1 ? "#7c3aed" : "#3a5bea"} strokeWidth="0.8" strokeDasharray={i === 1 ? "3 5" : "0"} />
          ))}
        </svg>
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-white/70">Hello {student.firstName}, your balance is</p>
            <p className="mt-1 font-display text-6xl font-extrabold tracking-tight sm:text-7xl">
              {fmtNum(balance)}
              <span className="ml-2 text-2xl font-semibold text-white/50">pts</span>
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              {data.onChainVerified ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Read live from the smart contract
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/20 px-3 py-1 font-semibold text-amber-200">{data.chainError}</span>
              )}
              {data.totalEarned !== null && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-white/70">
                  {fmtNum(data.totalEarned)} earned in total, {fmtNum(data.totalSpent)} spent
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-5">
            <div className="relative grid place-items-center">
              <ProgressRing value={nextReward ? nextReward.progress : 100} />
              <span className="absolute font-display text-2xl font-bold">{nextReward ? `${nextReward.progress}%` : "★"}</span>
            </div>
            <div className="max-w-[12rem]">
              {nextReward ? (
                <>
                  <p className="text-sm text-white/60">Next reward</p>
                  <p className="font-display text-lg font-bold leading-tight">{nextReward.name}</p>
                  <p className="mt-1 text-sm text-white/70">{nextReward.remaining} points to go</p>
                </>
              ) : (
                <>
                  <p className="font-display text-lg font-bold leading-tight">Every reward is within reach</p>
                  <p className="mt-1 text-sm text-white/70">Visit the store to spend your points.</p>
                </>
              )}
              <Link to="/student/rewards" className="mt-3 inline-flex text-sm font-semibold text-royal-200 hover:text-white">
                Open the rewards store
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Medal} label="Badges" value={`${totals.badges}/${totals.totalBadges}`} tone="violet" hint="Collected so far" />
        <StatCard icon={Trophy} label="Achievements" value={totals.achievements} tone="royal" hint="Verified on-chain" />
        <StatCard icon={Gift} label="Rewards redeemed" value={totals.redeemed} tone="emerald" />
        <StatCard icon={Sparkles} label="Rewards you can afford" value={data.affordableRewards} tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <h2 className="text-lg font-semibold">Balance over time</h2>
          {data.timeline.length ? (
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <AreaChart data={data.timeline.map((t) => ({ ...t, label: fmtDate(t.date, { year: undefined }) }))} margin={{ left: -16, right: 8 }}>
                  <defs>
                    <linearGradient id="bal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#2848d6" stopOpacity={0.3} />
                      <stop offset="1" stopColor="#2848d6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3e7f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "#6b7489" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} formatter={(v) => [`${v} pts`, "Balance"]} />
                  <Area type="stepAfter" dataKey="balance" stroke="#2848d6" strokeWidth={2.5} fill="url(#bal)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={CalendarDays} title="No points yet" message="Register for an event — once an organizer verifies your attendance, your points appear here." action={<Link to="/student/events" className="btn-primary">Browse events</Link>} />
          )}
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold">Points by activity type</h2>
          {data.pointsByCategory.length ? (
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <BarChart data={data.pointsByCategory.map((c) => ({ ...c, name: CATEGORY_LABEL[c.category] }))} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12, fill: "#4b5368" }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "#f1f3f8" }} contentStyle={{ borderRadius: 12, border: "1px solid #e3e7f0" }} formatter={(v) => [`${v} pts`, "Earned"]} />
                  <Bar dataKey="points" fill="#7c3aed" radius={[0, 8, 8, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-6 text-sm text-mist-500">Your achievements will be broken down by hackathons, workshops, trainings and competitions.</p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <Link to="/student/points" className="text-sm font-semibold text-royal-600 hover:underline">
            Full history
          </Link>
        </div>
        {data.recentActivity.length ? (
          <ul className="mt-3 divide-y divide-mist-100">
            {data.recentActivity.map((t) => {
              const plus = t.type !== "REDEEM";
              return (
                <li key={t.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${plus ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-600"}`}>
                    {plus ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900">{t.description}</p>
                    <p className="text-xs text-mist-500">{timeAgo(t.createdAt)}</p>
                  </div>
                  <StatusPill status={t.status} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-5 pb-6 pt-3 text-sm text-mist-500">Nothing here yet.</p>
        )}
      </section>
    </div>
  );
}
