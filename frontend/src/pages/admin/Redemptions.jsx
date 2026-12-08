import { useState } from "react";
import toast from "react-hot-toast";
import { Receipt, CheckCircle2 } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { EmptyState, ErrorState, Hash, Loader, PageHeader, Pagination, SearchInput, StatusPill, Tabs } from "../../components/ui";
import { fmtDateTime, fullName } from "../../utils/format";

export default function Redemptions() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/redemptions?page=${page}&pageSize=20${status ? `&status=${status}` : ""}${q ? `&search=${encodeURIComponent(q)}` : ""}`);

  const fulfill = async (r, fulfilled) => {
    try {
      await api.patch(`/redemptions/${r.id}/fulfill`, { fulfilled });
      toast.success(fulfilled ? "Marked as fulfilled" : "Marked as not fulfilled");
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div>
      <PageHeader title="Redemption requests" description="Rewards redeemed by students. Mark them fulfilled once the student has received the reward." actions={<SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Student or reward" className="w-60" />} />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: "", label: "All" }, { value: "COMPLETED", label: "Completed" }, { value: "PENDING", label: "Pending" }, { value: "FAILED", label: "Failed" }]} />
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={Receipt} title="No redemptions" message="Redemptions appear here as students spend their points." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Student</th><th className="table-head">Reward</th><th className="table-head">Points</th><th className="table-head">Date</th><th className="table-head">Blockchain</th><th className="table-head">Transaction</th><th className="table-head text-right">Fulfilment</th></tr></thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((r) => (
                    <tr key={r.id}>
                      <td className="table-cell"><p className="font-medium text-navy-900">{fullName(r.student)}</p><p className="text-xs text-mist-500">{r.student.studentNumber}</p></td>
                      <td className="table-cell">{r.reward.name}</td>
                      <td className="table-cell font-display font-bold">{r.pointsSpent}</td>
                      <td className="table-cell">{fmtDateTime(r.createdAt)}</td>
                      <td className="table-cell"><StatusPill status={r.status} />{r.failureReason && <p className="mt-1 max-w-[160px] text-xs text-red-600">{r.failureReason}</p>}</td>
                      <td className="table-cell"><Hash value={r.txHash} n={4} /></td>
                      <td className="table-cell text-right">
                        {r.status === "COMPLETED" && (r.fulfilled ? (
                          <button className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline" onClick={() => fulfill(r, false)} title="Click to undo"><CheckCircle2 className="h-4 w-4" /> Fulfilled</button>
                        ) : (
                          <button className="btn-success btn-sm" onClick={() => fulfill(r, true)}>Mark fulfilled</button>
                        ))}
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
    </div>
  );
}
