import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { Camera, Wallet, KeyRound, ShieldCheck, Medal, Trophy, Gift } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { Avatar, Field, Hash, PageHeader, Spinner, StatCard } from "../../components/ui";
import { fmtDate } from "../../utils/format";

const HARDHAT = { chainId: "0x7a69", chainName: "Hardhat Local", rpcUrls: ["http://127.0.0.1:8545"], nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 } };

function WalletCard({ user }) {
  const { data, loading, reload } = useApi("/users/me/wallet");
  const [mm, setMm] = useState(null);

  const addNetwork = async () => {
    if (!window.ethereum) return toast.error("MetaMask is not installed in this browser");
    try {
      await window.ethereum.request({ method: "wallet_addEthereumChain", params: [HARDHAT] });
      const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
      setMm(account);
      toast.success("MetaMask is connected to the local Hardhat network");
    } catch (e) {
      toast.error(e.message || "MetaMask request was rejected");
    }
  };

  return (
    <section className="card p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Wallet className="h-5 w-5 text-royal-600" /> Blockchain wallet</h2>
      <p className="mt-1 text-sm text-mist-500">
        Your account has its own wallet on the local network. {user.role === "STUDENT" ? "Points live here, and you sign redemptions with it." : "You sign verified rewards with it."}
      </p>
      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3"><dt className="text-mist-500">Address</dt><dd><Hash value={user.walletAddress} n={10} /></dd></div>
        {loading ? (
          <Spinner className="h-4 w-4 text-royal-600" />
        ) : data?.onChain ? (
          <>
            {user.role === "STUDENT" && <div className="flex justify-between"><dt className="text-mist-500">On-chain points</dt><dd className="font-display font-bold">{data.onChain.balance}</dd></div>}
            <div className="flex justify-between"><dt className="text-mist-500">Gas balance</dt><dd>{(Number(data.ethBalance) / 1e18).toFixed(4)} test ETH</dd></div>
            {data.authorized !== undefined && (
              <div className="flex justify-between"><dt className="text-mist-500">Authorized on contract</dt><dd className={data.authorized ? "font-semibold text-emerald-600" : "font-semibold text-red-600"}>{data.authorized ? "Yes" : "No"}</dd></div>
            )}
          </>
        ) : (
          <p className="text-amber-700">{data?.error || "Wallet data unavailable"}</p>
        )}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="btn-secondary btn-sm" onClick={() => reload()}><ShieldCheck className="h-3.5 w-3.5" /> Re-check on-chain</button>
        <button className="btn-secondary btn-sm" onClick={addNetwork}>Connect MetaMask to Hardhat</button>
      </div>
      {mm && <p className="mt-3 text-xs text-mist-500">MetaMask account connected: <Hash value={mm} /></p>}
    </section>
  );
}

function StudentSummary() {
  const { data } = useApi("/students/me/overview");
  if (!data) return null;
  return (
    <div className="grid grid-cols-3 gap-3">
      <StatCard icon={Trophy} label="Achievements" value={data.totals.achievements} />
      <StatCard icon={Medal} label="Badges" value={data.totals.badges} tone="violet" />
      <StatCard icon={Gift} label="Redeemed" value={data.totals.redeemed} tone="emerald" />
    </div>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, department: user.department || "", bio: user.bio || "" });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [busy, setBusy] = useState(null);
  const [errors, setErrors] = useState({});
  const fileRef = useRef(null);

  const save = async (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) return setErrors({ name: "First and last name are required" });
    setErrors({});
    setBusy("profile");
    try {
      setUser(await api.patch("/users/me", form));
      toast.success("Profile saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return setErrors({ pw: "New passwords do not match" });
    setErrors({});
    setBusy("pw");
    try {
      await api.post("/auth/change-password", { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success("Password changed");
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setErrors({ pw: err.message });
    } finally {
      setBusy(null);
    }
  };

  const uploadAvatar = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("image", file);
    setBusy("avatar");
    try {
      setUser(await api.post("/users/me/avatar", fd, { headers: { "Content-Type": "multipart/form-data" } }));
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
      fileRef.current.value = "";
    }
  };

  return (
    <div>
      <PageHeader title="My profile" description="Manage your personal details, password and wallet." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar user={user} size="h-20 w-20" className="text-xl" />
                <button onClick={() => fileRef.current.click()} className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full bg-royal-600 text-white shadow-card hover:bg-royal-700" aria-label="Change photo">
                  {busy === "avatar" ? <Spinner /> : <Camera className="h-4 w-4" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadAvatar(e.target.files[0])} />
              </div>
              <div>
                <p className="font-display text-xl font-bold">{user.firstName} {user.lastName}</p>
                <p className="text-sm text-mist-500">{user.email}</p>
                <p className="text-xs text-mist-400">{user.studentNumber ? `${user.studentNumber}, ` : ""}member since {fmtDate(user.createdAt)}</p>
              </div>
            </div>
            <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="pf"><input id="pf" className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
              <Field label="Last name" htmlFor="pl"><input id="pl" className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
              <Field label="Department" htmlFor="pd"><input id="pd" className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
              <Field label="Email" hint="Contact the administrator to change it" htmlFor="pe"><input id="pe" className="input" value={user.email} disabled /></Field>
              <div className="sm:col-span-2">
                <Field label="Bio" htmlFor="pb" error={errors.name}><textarea id="pb" className="input min-h-20" maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
              </div>
              <div className="sm:col-span-2"><button className="btn-primary" disabled={busy === "profile"}>{busy === "profile" && <Spinner />} Save changes</button></div>
            </form>
          </section>
          {user.role === "STUDENT" && <StudentSummary />}
        </div>
        <div className="space-y-6">
          <WalletCard user={user} />
          <section className="card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="h-5 w-5 text-royal-600" /> Change password</h2>
            <form onSubmit={changePw} className="mt-4 space-y-3">
              {errors.pw && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.pw}</p>}
              <Field label="Current password" htmlFor="c1"><input id="c1" type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
              <Field label="New password" hint="At least 8 characters with a letter and a number" htmlFor="c2"><input id="c2" type="password" className="input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></Field>
              <Field label="Confirm new password" htmlFor="c3"><input id="c3" type="password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></Field>
              <button className="btn-secondary" disabled={busy === "pw" || !pw.currentPassword || !pw.newPassword}>{busy === "pw" && <Spinner />} Change password</button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
