import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ShieldCheck, ShieldX, ShieldAlert, ShieldQuestion, Search, Blocks } from "lucide-react";
import api from "../../services/api";
import BadgeMedal from "../../components/BadgeMedal";
import { Loader, Hash } from "../../components/ui";
import { fmtDate, fmtDateTime } from "../../utils/format";

const LOOK = {
  VERIFIED: { icon: ShieldCheck, title: "Verified credential", ring: "ring-emerald-200", bg: "bg-emerald-600", soft: "bg-emerald-50 text-emerald-800" },
  REVOKED: { icon: ShieldAlert, title: "Revoked credential", ring: "ring-amber-200", bg: "bg-amber-500", soft: "bg-amber-50 text-amber-800" },
  INVALID: { icon: ShieldX, title: "Invalid credential", ring: "ring-red-200", bg: "bg-red-600", soft: "bg-red-50 text-red-800" },
  UNAVAILABLE: { icon: ShieldQuestion, title: "Verification unavailable", ring: "ring-mist-200", bg: "bg-mist-500", soft: "bg-mist-100 text-mist-700" },
};

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-1 border-b border-mist-100 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm text-mist-500">{label}</dt>
      <dd className="text-sm font-medium text-navy-900 sm:text-right">{children}</dd>
    </div>
  );
}

export default function VerifyCredential() {
  const { credentialId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(credentialId));
  const [error, setError] = useState(null);
  const [query, setQuery] = useState(credentialId || "");

  useEffect(() => {
    if (!credentialId) return;
    setLoading(true);
    setError(null);
    api
      .get(`/credentials/verify/${encodeURIComponent(credentialId)}`)
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [credentialId]);

  const look = data ? LOOK[data.status] || LOOK.INVALID : null;

  return (
    <div className="min-h-screen bg-mist-100">
      <header className="bg-navy-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2 text-white">
            <ShieldCheck className="h-5 w-5 text-royal-200" />
            <span className="font-display font-bold">Campus Rewards</span>
          </Link>
          <span className="text-xs text-white/60">Public credential verification</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        <form
          className="mb-8 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) navigate(`/verify/${query.trim()}`);
          }}
        >
          <label className="relative flex-1">
            <span className="sr-only">Credential ID</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
            <input className="input pl-9 font-mono uppercase" placeholder="Enter a credential ID, e.g. TRS-7K2M9QX4" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button className="btn-primary">Verify</button>
        </form>

        {!credentialId && <p className="text-center text-sm text-mist-500">Scan a credential QR code or enter its ID to check it against the blockchain.</p>}
        {loading && <Loader label="Checking the blockchain…" />}
        {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error.message}</p>}

        {data && look && (
          <article className={`animate-rise overflow-hidden rounded-3xl bg-white shadow-lift ring-1 ${look.ring}`}>
            <div className={`${look.bg} flex items-center gap-4 px-6 py-6 text-white sm:px-8`}>
              <look.icon className="h-12 w-12 shrink-0" strokeWidth={1.75} />
              <div>
                <h1 className="font-display text-2xl font-bold text-white">{look.title}</h1>
                <p className="text-sm text-white/85">{data.message}</p>
              </div>
            </div>

            {data.found && (
              <div className="px-6 py-6 sm:px-8">
                <div className="flex items-center gap-4">
                  <BadgeMedal badge={data.badge || { name: data.achievement }} size={76} locked={data.status !== "VERIFIED"} />
                  <div>
                    <p className="font-display text-xl font-bold text-navy-900">{data.achievement}</p>
                    {data.event && <p className="text-sm text-mist-500">{data.event}</p>}
                    <p className="mt-1 text-sm text-mist-600">Awarded to {data.holder}</p>
                  </div>
                </div>

                <dl className="mt-6">
                  <Row label="Credential ID">
                    <span className="font-mono">{data.credentialId}</span>
                  </Row>
                  <Row label="Issuer">{data.issuer}</Row>
                  <Row label="Issue date">{fmtDate(data.issueDate)}</Row>
                  {data.status === "REVOKED" && (
                    <Row label="Revoked">
                      {fmtDate(data.revokedAt)} — {data.revokeReason}
                    </Row>
                  )}
                </dl>

                {data.chain && (
                  <section className="mt-6 rounded-2xl bg-mist-50 p-5">
                    <h2 className="flex items-center gap-2 text-base font-semibold">
                      <Blocks className="h-4 w-4 text-royal-600" /> Blockchain record
                    </h2>
                    <dl className="mt-2">
                      <Row label="Credential hash">
                        <Hash value={data.hash} n={10} />
                      </Row>
                      <Row label="Transaction">
                        <Hash value={data.txHash} n={10} />
                      </Row>
                      <Row label="Smart contract">
                        <Hash value={data.chain.contractAddress} n={8} />
                      </Row>
                      <Row label="Registered on-chain">{data.chain.registeredAt ? fmtDateTime(data.chain.registeredAt) : "Not registered"}</Row>
                      <Row label="Data matches chain record">
                        <span className={data.hashMatches && data.chain.registered && data.chain.walletMatches ? "text-emerald-700" : "text-red-700"}>
                          {data.hashMatches && data.chain.registered && data.chain.walletMatches ? "Yes — the record has not been altered" : "No"}
                        </span>
                      </Row>
                    </dl>
                  </section>
                )}
              </div>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
