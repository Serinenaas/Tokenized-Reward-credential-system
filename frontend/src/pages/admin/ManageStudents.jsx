import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Users } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { Avatar, ConfirmDialog, EmptyState, ErrorState, Hash, Loader, PageHeader, Pagination, SearchInput, StatusPill, Tabs } from "../../components/ui";
import { fullName } from "../../utils/format";

export default function ManageStudents() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/admin/students?page=${page}&pageSize=15${q ? `&search=${encodeURIComponent(q)}` : ""}${status ? `&status=${status}` : ""}`);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${target.id}/status`, { isActive: !target.isActive });
      toast.success(`${fullName(target)} ${target.isActive ? "deactivated" : "activated"}`);
      setTarget(null);
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Students" description="Registered students, their points and activity." actions={<SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Name, email, student number" className="w-72" />} />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Deactivated" }]} />
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={Users} title="No students found" message={q ? "No student matches your search." : "Students appear here when they register."} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Student</th><th className="table-head">Department</th><th className="table-head">Points</th><th className="table-head">Badges</th><th className="table-head">Participations</th><th className="table-head">Wallet</th><th className="table-head">Status</th><th className="table-head text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((s) => (
                    <tr key={s.id} className="hover:bg-mist-50/60">
                      <td className="table-cell"><Link to={`/admin/students/${s.id}`} className="flex items-center gap-3"><Avatar user={s} size="h-8 w-8" /><div><p className="font-medium text-navy-900 hover:text-royal-600">{fullName(s)}</p><p className="text-xs text-mist-500">{s.email}</p></div></Link></td>
                      <td className="table-cell">{s.department || "—"}<p className="text-xs text-mist-400">{s.studentNumber}</p></td>
                      <td className="table-cell font-display font-bold text-navy-900">{s.pointsBalance}</td>
                      <td className="table-cell">{s._count.badges}</td>
                      <td className="table-cell">{s._count.participations}</td>
                      <td className="table-cell"><Hash value={s.walletAddress} n={4} /></td>
                      <td className="table-cell"><StatusPill status={s.isActive ? "ACTIVE" : "INACTIVE"} label={s.isActive ? "Active" : "Deactivated"} /></td>
                      <td className="table-cell"><div className="flex justify-end gap-1.5"><Link to={`/admin/students/${s.id}`} className="btn-secondary btn-sm">View profile</Link><button className={s.isActive ? "btn-danger btn-sm" : "btn-success btn-sm"} onClick={() => setTarget(s)}>{s.isActive ? "Deactivate" : "Activate"}</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </div>
      <ConfirmDialog open={Boolean(target)} title={target?.isActive ? "Deactivate account?" : "Activate account?"} message={target?.isActive ? `${fullName(target)} will be signed out and unable to log in. Their points and credentials stay on the blockchain.` : `${fullName(target)} will be able to sign in again.`} confirmLabel={target?.isActive ? "Deactivate" : "Activate"} tone={target?.isActive ? "danger" : "success"} busy={busy} onConfirm={toggle} onClose={() => setTarget(null)} />
    </div>
  );
}
