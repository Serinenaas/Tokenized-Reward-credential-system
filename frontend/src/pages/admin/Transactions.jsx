import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Link2, RefreshCw } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { EmptyState, ErrorState, Hash, Loader, PageHeader, Pagination, SearchInput, Spinner, StatCard, StatusPill } from "../../components/ui";
import { fmtDateTime, fullName } from "../../utils/format";

const TYPES = { AWARD: "Points awarded", REDEEM: "Points redeemed", ACHIEVEMENT: "Badge registered", REVOKE: "Credential revoked", ORGANIZER_AUTH: "Organizer authorization", WALLET_FUNDING: "Wallet gas funding" };

export default function Transactions() {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);
  const qs = new URLSearchParams({ page, pageSize: 25 });
  if (type) qs.set("type", type);
  if (status) qs.set("status", status);
  if (q) qs.set("search", q);
  const { data, loading, error, reload } = useApi(`/blockchain/transactions?${qs}`);
  const chain = useApi("/blockchain/status");

  const reconcile = async () => {
    setBusy(true);
    try {
      const r = await api.post("/blockchain/reconcile");
      toast.success(r.length ? `Checked ${r.length} pending transaction(s)` : "No pending transactions");
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const c = chain.data;
  return (
    <div>
      <PageHeader title="Blockchain transactions" description="Every transaction the platform sent to the StudentRewardSystem contract." actions={<button className="btn-secondary" onClick={reconcile} disabled={busy}>{busy ? <Spinner /> : <RefreshCw className="h-4 w-4" />} Re-check pending</button>} />
      {c && (
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Network" value={c.connected ? `Chain ${c.chainId}` : "Offline"} hint={c.rpcUrl} tone={c.connected ? "emerald" : "rose"} />
          <StatCard label="Latest block" value={c.blockNumber ?? "—"} />
          <StatCard label="Points awarded on-chain" value={c.onChain?.totalPointsAwarded ?? "—"} tone="violet" />
          <StatCard label="Contract" value={<Hash value={c.contractAddress} n={6} />} hint={c.contractDeployed ? "Deployed" : "Not deployed"} />
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="input w-56" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Type"><option value="">All types</option>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option><option value="CONFIRMED">Confirmed</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option></select>
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Hash, wallet or description" className="w-72" />
      </div>
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={Link2} title="No transactions" message="Transactions appear when points are awarded or redeemed." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px]">
                <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Transaction hash</th><th className="table-head">Type</th><th className="table-head">Student wallet</th><th className="table-head">Points</th><th className="table-head">Status</th><th className="table-head">Timestamp</th><th className="table-head" /></tr></thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((t) => (
                    <tr key={t.id} className="hover:bg-mist-50/60">
                      <td className="table-cell"><Hash value={t.txHash} /><p className="mt-1 max-w-[260px] truncate text-xs text-mist-500">{t.description}</p></td>
                      <td className="table-cell">{TYPES[t.type]}</td>
                      <td className="table-cell"><Hash value={t.walletAddress} n={4} />{t.student && <p className="mt-1 text-xs text-mist-500">{fullName(t.student)}</p>}</td>
                      <td className={`table-cell font-display font-bold ${t.type === "REDEEM" ? "text-violet-600" : t.type === "AWARD" ? "text-emerald-600" : ""}`}>{t.points ? `${t.type === "REDEEM" ? "-" : "+"}${t.points}` : "—"}</td>
                      <td className="table-cell"><StatusPill status={t.status} />{t.errorMessage && t.status !== "CONFIRMED" && <p className="mt-1 max-w-[180px] text-xs text-red-600">{t.errorMessage}</p>}</td>
                      <td className="table-cell whitespace-nowrap">{fmtDateTime(t.confirmedAt || t.createdAt)}</td>
                      <td className="table-cell text-right"><Link className="btn-secondary btn-sm" to={`/admin/transactions/${t.id}`}>Details</Link></td>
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
