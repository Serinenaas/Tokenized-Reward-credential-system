import { useState } from "react";
import { History } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { EmptyState, ErrorState, Hash, Loader, PageHeader, StatusPill, Tabs } from "../../components/ui";
import { fmtDateTime } from "../../utils/format";

export default function PointsHistory() {
  const { data, loading, error, reload } = useApi("/students/me/points-history");
  const [tab, setTab] = useState("ALL");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const rows = data.filter((t) => (tab === "ALL" ? true : tab === "EARNED" ? t.type !== "REDEEM" : t.type === "REDEEM"));
  const earned = data.filter((t) => t.type === "AWARD" && t.status === "CONFIRMED").reduce((a, t) => a + t.points, 0);
  const spent = data.filter((t) => t.type === "REDEEM" && t.status === "CONFIRMED").reduce((a, t) => a + t.points, 0);

  return (
    <div>
      <PageHeader title="Points history" description={`${earned} points earned and ${spent} redeemed. Each line is a blockchain transaction.`} />
      <Tabs tabs={[{ value: "ALL", label: "All", count: data.length }, { value: "EARNED", label: "Earned" }, { value: "SPENT", label: "Redeemed" }]} value={tab} onChange={setTab} />
      <div className="card overflow-hidden">
        {!rows.length ? (
          <EmptyState icon={History} title="No transactions" message="Points you earn and spend will be listed here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead className="border-b border-mist-200 bg-mist-50">
                <tr><th className="table-head">Points</th><th className="table-head">Activity</th><th className="table-head">Date</th><th className="table-head">Status</th><th className="table-head">Transaction hash</th></tr>
              </thead>
              <tbody className="divide-y divide-mist-100">
                {rows.map((t) => {
                  const sign = t.type === "REDEEM" ? "-" : "+";
                  const label = t.participation?.event?.title || t.redemption?.reward?.name || t.description.replace(/^[+-]\d+ points: /, "");
                  return (
                    <tr key={t.id}>
                      <td className={`table-cell font-display text-base font-bold ${t.type === "REDEEM" ? "text-violet-600" : "text-emerald-600"}`}>{t.type === "ACHIEVEMENT" ? "Badge" : `${sign}${t.points}`}</td>
                      <td className="table-cell font-medium text-navy-900">{label}</td>
                      <td className="table-cell">{fmtDateTime(t.createdAt)}</td>
                      <td className="table-cell"><StatusPill status={t.status} /></td>
                      <td className="table-cell"><Hash value={t.txHash} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
