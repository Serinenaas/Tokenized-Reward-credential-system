import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { ErrorState, Hash, Loader, StatusPill } from "../../components/ui";
import { fmtDateTime, fullName } from "../../utils/format";

function Row({ label, children }) {
  return (
    <div className="grid gap-1 border-b border-mist-100 py-3 last:border-0 sm:grid-cols-[200px_1fr]">
      <dt className="text-sm text-mist-500">{label}</dt>
      <dd className="break-all text-sm text-navy-900">{children}</dd>
    </div>
  );
}

export default function TransactionDetail() {
  const { id } = useParams();
  const { data: t, loading, error, reload } = useApi(`/blockchain/transactions/${id}`);
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const oc = t.onChain;
  return (
    <div className="space-y-6">
      <Link to="/admin/transactions" className="inline-flex items-center gap-1.5 text-sm font-medium text-mist-600 hover:text-navy-900"><ArrowLeft className="h-4 w-4" /> All transactions</Link>
      <section className="card p-6">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">{t.description}</h1><StatusPill status={t.status} /></div>
        {t.explorerUrl && t.txHash && <a href={t.explorerUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-royal-600 hover:underline">View in block explorer <ExternalLink className="h-3.5 w-3.5" /></a>}
        <dl className="mt-4">
          <Row label="Transaction hash"><span className="font-mono">{t.txHash || "Not sent"}</span></Row>
          <Row label="Type">{t.type}</Row>
          <Row label="Points">{t.points ?? "—"}</Row>
          <Row label="Student">{t.student ? <Link className="text-royal-600 hover:underline" to={`/admin/students/${t.student.id}`}>{fullName(t.student)}</Link> : "—"}</Row>
          <Row label="Student wallet"><span className="font-mono">{t.walletAddress || "—"}</span></Row>
          <Row label="Sent from"><span className="font-mono">{t.fromAddress || "—"}</span></Row>
          <Row label="Initiated by">{t.initiatedBy ? `${fullName(t.initiatedBy)} (${t.initiatedBy.role.toLowerCase()})` : "—"}</Row>
          {t.participation && <Row label="Event">{t.participation.event.title}</Row>}
          {t.redemption && <Row label="Reward">{t.redemption.reward.name}</Row>}
          <Row label="Reference id"><span className="font-mono">{t.referenceId || "—"}</span></Row>
          <Row label="Created">{fmtDateTime(t.createdAt)}</Row>
          <Row label="Confirmed">{fmtDateTime(t.confirmedAt)}</Row>
          {t.errorMessage && <Row label="Error"><span className="text-red-600">{t.errorMessage}</span></Row>}
        </dl>
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Read from the blockchain node</h2>
        {!oc ? <p className="mt-2 text-sm text-mist-500">This transaction was never sent.</p> : oc.error ? <p className="mt-2 text-sm text-amber-700">{oc.error}</p> : (
          <>
            <dl className="mt-3">
              <Row label="Receipt status"><StatusPill status={oc.status === "success" ? "CONFIRMED" : oc.status === "pending" ? "PENDING" : "FAILED"} label={oc.status} /></Row>
              <Row label="Block">{oc.blockNumber} <Hash value={oc.blockHash} className="ml-2" /></Row>
              <Row label="Block timestamp">{fmtDateTime(oc.timestamp)}</Row>
              <Row label="From"><span className="font-mono">{oc.from}</span></Row>
              <Row label="To (contract)"><span className="font-mono">{oc.to}</span></Row>
              <Row label="Nonce">{oc.nonce}</Row>
              <Row label="Gas used">{oc.gasUsed}</Row>
              <Row label="Value">{oc.value} ETH</Row>
            </dl>
            <h3 className="mt-6 text-base font-semibold">Contract events</h3>
            {!oc.events.length ? <p className="mt-2 text-sm text-mist-500">No contract events (e.g. a plain ETH transfer).</p> : (
              <div className="mt-3 space-y-3">
                {oc.events.map((ev, i) => (
                  <div key={i} className="rounded-xl bg-mist-50 p-4">
                    <p className="font-display font-semibold text-violet-700">{ev.name}</p>
                    <dl className="mt-2 grid gap-1 text-xs">
                      {Object.entries(ev.args).map(([k, v]) => <div key={k} className="grid grid-cols-[140px_1fr] gap-2"><dt className="text-mist-500">{k}</dt><dd className="break-all font-mono text-navy-900">{String(v)}</dd></div>)}
                    </dl>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
