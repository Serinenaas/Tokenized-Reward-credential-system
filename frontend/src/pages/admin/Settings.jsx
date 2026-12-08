import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useApi } from "../../hooks/useApi";
import api from "../../services/api";
import { ErrorState, Field, Hash, Loader, PageHeader, Spinner } from "../../components/ui";
import Profile from "../shared/Profile";

export default function Settings() {
  const { data, loading, error, reload } = useApi("/admin/settings");
  const chain = useApi("/blockchain/status");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => data && setForm(data), [data]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setForm(await api.put("/admin/settings", { universityName: form.universityName, supportEmail: form.supportEmail, allowSelfRegistration: form.allowSelfRegistration, pointsLabel: form.pointsLabel }));
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !form) return error ? <ErrorState error={error} onRetry={reload} /> : <Loader />;
  return (
    <div className="space-y-10">
      <div>
        <PageHeader title="System settings" description="Basic configuration for the platform." />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <form onSubmit={save} className="card space-y-4 p-6">
            <Field label="University name" hint="Shown as the issuer on new credentials" htmlFor="un"><input id="un" className="input" value={form.universityName} onChange={(e) => setForm({ ...form, universityName: e.target.value })} /></Field>
            <Field label="Support email" htmlFor="se"><input id="se" type="email" className="input" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></Field>
            <Field label="Points label" htmlFor="pl"><input id="pl" className="input" value={form.pointsLabel} onChange={(e) => setForm({ ...form, pointsLabel: e.target.value })} /></Field>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-royal-600" checked={form.allowSelfRegistration} onChange={(e) => setForm({ ...form, allowSelfRegistration: e.target.checked })} /> Allow students to create their own accounts</label>
            <button className="btn-primary" disabled={busy}>{busy && <Spinner />} Save settings</button>
          </form>
          <section className="card p-6">
            <h2 className="text-lg font-semibold">Blockchain connection</h2>
            {chain.data && (
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-mist-500">RPC</dt><dd className="font-mono text-xs">{chain.data.rpcUrl}</dd></div>
                <div className="flex justify-between"><dt className="text-mist-500">Chain id</dt><dd>{chain.data.chainId}</dd></div>
                <div className="flex justify-between"><dt className="text-mist-500">Connected</dt><dd className={chain.data.connected ? "text-emerald-600" : "text-red-600"}>{chain.data.connected ? "Yes" : "No"}</dd></div>
                <div className="flex justify-between"><dt className="text-mist-500">Contract</dt><dd><Hash value={chain.data.contractAddress} /></dd></div>
                <div className="flex justify-between"><dt className="text-mist-500">Admin signer</dt><dd><Hash value={chain.data.adminAddress} /></dd></div>
              </dl>
            )}
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">The backend signs admin transactions with a development key from <code>.env</code>. That is fine for a local Hardhat network only; production needs a managed key service.</p>
          </section>
        </div>
      </div>
      <Profile />
    </div>
  );
}
