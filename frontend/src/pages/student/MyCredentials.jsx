import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import { ScrollText, ExternalLink, Link2, QrCode } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { EmptyState, ErrorState, Hash, Loader, Modal, PageHeader, StatusPill } from "../../components/ui";
import BadgeMedal from "../../components/BadgeMedal";
import { copyText, fmtDate } from "../../utils/format";

// The QR code always points at the frontend that is serving this page.
const verifyLink = (id) => `${window.location.origin}/verify/${id}`;

export default function MyCredentials() {
  const { data, loading, error, reload } = useApi("/students/me/credentials");
  const [qr, setQr] = useState(null);
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const share = async (c) => {
    if (await copyText(verifyLink(c.credentialId))) toast.success("Verification link copied");
    else toast.error("Copy failed — select the link manually");
  };

  return (
    <div>
      <PageHeader title="My credentials" description="Digital credentials anyone can verify against the blockchain with the link or QR code." />
      {!data.length ? (
        <div className="card">
          <EmptyState icon={ScrollText} title="No credentials yet" message="A credential is issued automatically each time points are awarded for an activity." action={<Link to="/student/events" className="btn-primary">Browse events</Link>} />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.map((c) => (
            <article key={c.id} className="card overflow-hidden">
              <div className="flex items-start gap-4 border-b border-mist-100 bg-gradient-to-br from-white to-royal-50/60 p-5">
                <BadgeMedal badge={c.badge || { name: c.title, icon: "ScrollText", color: "#2848d6" }} size={64} locked={c.status === "REVOKED"} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold leading-snug">{c.title}</h3>
                  <p className="text-sm text-mist-600">{c.participation?.event?.title || c.description}</p>
                  <p className="mt-1 font-mono text-xs text-mist-500">{c.credentialId}</p>
                </div>
                <StatusPill status={c.status} label={c.status === "VALID" ? "Valid" : "Revoked"} />
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto]">
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-mist-500">Issuer</dt><dd className="text-right font-medium">{c.issuerName}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-mist-500">Issue date</dt><dd className="font-medium">{fmtDate(c.issueDate)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-mist-500">Credential hash</dt><dd><Hash value={c.hash} /></dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-mist-500">Transaction</dt><dd><Hash value={c.txHash} /></dd></div>
                </dl>
                <button onClick={() => setQr(c)} className="mx-auto rounded-xl border border-mist-200 p-2 hover:border-royal-300" aria-label="Show QR code">
                  <QRCodeSVG value={verifyLink(c.credentialId)} size={96} fgColor="#0f1b3d" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-mist-100 bg-mist-50 px-5 py-3">
                <Link to={`/verify/${c.credentialId}`} target="_blank" className="btn-secondary btn-sm"><ExternalLink className="h-3.5 w-3.5" /> Open verification page</Link>
                <button className="btn-secondary btn-sm" onClick={() => share(c)}><Link2 className="h-3.5 w-3.5" /> Copy share link</button>
                <button className="btn-ghost btn-sm" onClick={() => setQr(c)}><QrCode className="h-3.5 w-3.5" /> QR code</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Modal open={Boolean(qr)} onClose={() => setQr(null)} title="Scan to verify" size="max-w-sm">
        {qr && (
          <div className="text-center">
            <div className="inline-block rounded-2xl border border-mist-200 p-4">
              <QRCodeSVG value={verifyLink(qr.credentialId)} size={220} fgColor="#0f1b3d" level="M" includeMargin={false} />
            </div>
            <p className="mt-3 font-display font-bold">{qr.title}</p>
            <p className="mt-1 break-all font-mono text-xs text-mist-500">{verifyLink(qr.credentialId)}</p>
            <button className="btn-primary mt-4" onClick={() => share(qr)}>Copy link</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
