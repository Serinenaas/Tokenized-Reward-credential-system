import { useState } from "react";
import { History } from "lucide-react";
import { useApi, useDebounced } from "../../hooks/useApi";
import { EmptyState, ErrorState, Hash, Loader, PageHeader, Pagination, SearchInput, StatusPill } from "../../components/ui";
import { fmtDateTime, fullName } from "../../utils/format";

export default function VerificationHistory() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/participations?history=true&page=${page}&pageSize=20${q ? `&search=${encodeURIComponent(q)}` : ""}`);
  return (
    <div>
      <PageHeader title="Verification history" description="Every decision made on your events and the status of its reward." actions={<SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search student or event" className="w-64" />} />
      <div className="card overflow-hidden">
        {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
          <EmptyState icon={History} title="No decisions yet" message="Verified and rejected requests will be listed here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead className="border-b border-mist-200 bg-mist-50">
                  <tr><th className="table-head">Student</th><th className="table-head">Event</th><th className="table-head">Verification</th><th className="table-head">Date</th><th className="table-head">Verified by</th><th className="table-head">Reward</th></tr>
                </thead>
                <tbody className="divide-y divide-mist-100">
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <td className="table-cell"><p className="font-medium text-navy-900">{fullName(p.student)}</p><p className="text-xs text-mist-500">{p.student.studentNumber}</p></td>
                      <td className="table-cell">{p.event.title}</td>
                      <td className="table-cell"><StatusPill status={p.status} /></td>
                      <td className="table-cell">{fmtDateTime(p.verifiedAt)}</td>
                      <td className="table-cell">{fullName(p.verifiedBy)}</td>
                      <td className="table-cell"><div className="flex items-center gap-2"><StatusPill status={p.rewardStatus} />{p.transactions?.[0]?.txHash && <Hash value={p.transactions[0].txHash} n={4} />}</div></td>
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
