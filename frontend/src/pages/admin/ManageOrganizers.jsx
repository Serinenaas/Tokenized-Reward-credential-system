import { useState } from "react";
import toast from "react-hot-toast";
import { UserPlus, UserCog, ShieldCheck, ShieldOff, CalendarDays } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { Avatar, EmptyState, ErrorState, Field, Hash, Loader, Modal, PageHeader, SearchInput, Spinner, StatusPill } from "../../components/ui";
import { fullName } from "../../utils/format";

const EMPTY = { firstName: "", lastName: "", email: "", password: "", department: "", eventIds: [] };

function EventPicker({ events, value, onChange }) {
  return (
    <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-mist-200 p-2">
      {!events?.length && <p className="p-2 text-sm text-mist-500">No events yet.</p>}
      {events?.map((e) => (
        <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-mist-50">
          <input type="checkbox" className="h-4 w-4 accent-royal-600" checked={value.includes(e.id)} onChange={(ev) => onChange(ev.target.checked ? [...value, e.id] : value.filter((x) => x !== e.id))} />
          <span className="flex-1">{e.title}</span>
          {e.status === "ARCHIVED" && <span className="text-xs text-mist-400">archived</span>}
        </label>
      ))}
    </div>
  );
}

export default function ManageOrganizers() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/organizers${q ? `?search=${encodeURIComponent(q)}` : ""}`);
  const events = useApi("/events?status=ALL&pageSize=100");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [assign, setAssign] = useState(null);
  const [assignIds, setAssignIds] = useState([]);
  const [busy, setBusy] = useState(null);

  const create = async () => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = "Required";
    if (!form.lastName.trim()) errs.lastName = "Required";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = "At least 8 characters with a letter and a number";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy("create");
    try {
      await api.post("/organizers", form);
      toast.success("Organizer created and authorized on-chain");
      setCreateOpen(false);
      setForm(EMPTY);
      reload({ silent: true });
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(null);
    }
  };

  const patch = async (o, body, msg) => {
    setBusy(o.id);
    try {
      await api.patch(`/organizers/${o.id}`, body);
      toast.success(msg);
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const saveAssign = async () => {
    setBusy("assign");
    try {
      await api.put(`/organizers/${assign.id}/events`, { eventIds: assignIds });
      toast.success("Event assignments saved");
      setAssign(null);
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader title="Organizers" description="Organizers verify participation for the events assigned to them. Each has a wallet authorized on the smart contract." actions={<><SearchInput value={search} onChange={setSearch} placeholder="Search organizers" className="w-56" /><button className="btn-primary" onClick={() => { setForm(EMPTY); setErrors({}); setCreateOpen(true); }}><UserPlus className="h-4 w-4" /> New organizer</button></>} />
      {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <div className="card"><EmptyState icon={UserCog} title="No organizers yet" message="Create an organizer account to start verifying participation." /></div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.map((o) => (
            <article key={o.id} className="card p-5">
              <div className="flex items-start gap-4">
                <Avatar user={o} size="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{fullName(o)}</h3><StatusPill status={o.isActive ? "ACTIVE" : "INACTIVE"} label={o.isActive ? "Active" : "Deactivated"} /></div>
                  <p className="text-sm text-mist-500">{o.email}{o.department ? `, ${o.department}` : ""}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-mist-500">Wallet <Hash value={o.walletAddress} n={4} /> <span>{o._count?.verifiedParticipations || 0} verifications</span></div>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs font-semibold text-mist-500">Assigned events</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {o.organizedEvents.length ? o.organizedEvents.map(({ event }) => <span key={event.id} className="rounded-lg bg-royal-50 px-2 py-1 text-xs font-medium text-royal-700">{event.title}</span>) : <span className="text-sm text-mist-400">None</span>}
                </div>
              </div>
              <div className="mt-4 grid gap-2 rounded-xl bg-mist-50 p-3 text-sm sm:grid-cols-2">
                <label className="flex items-center justify-between gap-2"><span>Can verify participation</span><input type="checkbox" className="h-4 w-4 accent-royal-600" checked={o.canVerify} disabled={busy === o.id} onChange={(e) => patch(o, { canVerify: e.target.checked }, "Permission updated")} /></label>
                <label className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5">{o.onChainAuthorized ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <ShieldOff className="h-4 w-4 text-red-500" />} Authorized on-chain</span><input type="checkbox" className="h-4 w-4 accent-royal-600" checked={o.onChainAuthorized} disabled={busy === o.id} onChange={(e) => patch(o, { onChainAuthorized: e.target.checked }, e.target.checked ? "Organizer authorized on the contract" : "Organizer authorization revoked on the contract")} /></label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-secondary btn-sm" onClick={() => { setAssign(o); setAssignIds(o.organizedEvents.map((x) => x.event.id)); }}><CalendarDays className="h-3.5 w-3.5" /> Assign events</button>
                <button className={o.isActive ? "btn-danger btn-sm" : "btn-success btn-sm"} disabled={busy === o.id} onClick={() => patch(o, { isActive: !o.isActive }, o.isActive ? "Organizer deactivated" : "Organizer activated")}>{busy === o.id && <Spinner />} {o.isActive ? "Deactivate" : "Activate"}</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New organizer" footer={<><button className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button className="btn-primary" onClick={create} disabled={busy === "create"}>{busy === "create" && <Spinner />} {busy === "create" ? "Creating wallet…" : "Create organizer"}</button></>}>
        <div className="space-y-4">
          {errors.form && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" error={errors.firstName} htmlFor="of"><input id="of" className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
            <Field label="Last name" error={errors.lastName} htmlFor="ol"><input id="ol" className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
          </div>
          <Field label="Email" error={errors.email} htmlFor="oe"><input id="oe" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Temporary password" error={errors.password} hint="Share it with the organizer; they can change it in their profile" htmlFor="op"><input id="op" type="text" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <Field label="Department" htmlFor="od"><input id="od" className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
          <Field label="Assign events"><EventPicker events={events.data?.items} value={form.eventIds} onChange={(ids) => setForm({ ...form, eventIds: ids })} /></Field>
        </div>
      </Modal>

      <Modal open={Boolean(assign)} onClose={() => setAssign(null)} title={assign ? `Events for ${fullName(assign)}` : ""} footer={<><button className="btn-secondary" onClick={() => setAssign(null)}>Cancel</button><button className="btn-primary" onClick={saveAssign} disabled={busy === "assign"}>{busy === "assign" && <Spinner />} Save assignments</button></>}>
        <EventPicker events={events.data?.items} value={assignIds} onChange={setAssignIds} />
      </Modal>
    </div>
  );
}
