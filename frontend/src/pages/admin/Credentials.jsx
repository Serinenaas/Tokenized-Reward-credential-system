import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ScrollText, ExternalLink, Ban } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { EmptyState, ErrorState, Field, Hash, Loader, Modal, PageHeader, Pagination, SearchInput, Spinner, StatusPill } from "../../components/ui";
import { fmtDate, fullName } from "../../utils/format";

export default function Credentials() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/credentials?page=${page}&pageSize=20${q ? `&search=${encodeURIComponent(q)}` : ""}`);
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const revoke = async () => {
    if (reason.trim().length < 3) return setErr("Give a reason (shown on the verification page)");
    setBusy(true);
    try {
      await api.post(`/credentials/${target.id}/revoke`, { reason });
      toast.success("Credential revoked on-chain");
      setTarget(null);
      reload({ silent: true });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Credentials" description="All issued credentials. Revoking one marks it as revoked on the smart contract." actions={<SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="ID, title or student" className="w-60" />} />
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={ScrollText} title="No credentials issued yet" message="Credentials are issued when points are awarded." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Credential</th><th className="table-head">Achievement</th><th className="table-head">Student</th><th className="table-head">Issued</th><th className="table-head">Hash</th><th className="table-head">Status</th><th className="table-head text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      <td className="table-cell font-mono text-xs">{c.credentialId}</td>
                      <td className="table-cell font-medium text-navy-900">{c.title}</td>
                      <td className="table-cell"><Link to={`/admin/students/${c.student.id}`} className="hover:text-royal-600">{fullName(c.student)}</Link></td>
                      <td className="table-cell">{fmtDate(c.issueDate)}</td>
                      <td className="table-cell"><Hash value={c.hash} n={4} /></td>
                      <td className="table-cell"><StatusPill status={c.status} /></td>
                      <td className="table-cell"><div className="flex justify-end gap-1.5"><Link to={`/verify/${c.credentialId}`} target="_blank" className="btn-ghost btn-sm" title="Open verification page"><ExternalLink className="h-4 w-4" /></Link>{c.status === "VALID" && <button className="btn-danger btn-sm" onClick={() => { setTarget(c); setReason(""); setErr(null); }}><Ban className="h-3.5 w-3.5" /> Revoke</button>}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </div>
      <Modal open={Boolean(target)} onClose={() => !busy && setTarget(null)} title="Revoke credential" footer={<><button className="btn-secondary" onClick={() => setTarget(null)} disabled={busy}>Cancel</button><button className="btn bg-red-600 text-white hover:bg-red-700" onClick={revoke} disabled={busy}>{busy && <Spinner />} Revoke on-chain</button></>}>
        <p className="text-sm text-mist-600">"{target?.title}" ({target?.credentialId}) will show as revoked to anyone who verifies it. This is recorded permanently on the blockchain and cannot be undone. Points already awarded are not removed.</p>
        {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <div className="mt-4"><Field label="Reason" htmlFor="rr"><input id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Issued by mistake" /></Field></div>
      </Modal>
    </div>
  );
}
