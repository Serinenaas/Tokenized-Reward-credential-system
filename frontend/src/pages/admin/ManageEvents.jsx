import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarPlus, Pencil, Archive, ArchiveRestore, Trash2, Users, CalendarDays } from "lucide-react";
import api from "../../services/api";
import { useApi, useDebounced } from "../../hooks/useApi";
import { ConfirmDialog, EmptyState, ErrorState, Field, Loader, Modal, PageHeader, SearchInput, Spinner, StatusPill, Tabs } from "../../components/ui";
import ImageUpload from "../../components/ImageUpload";
import EventCover from "../../components/EventCover";
import { CATEGORY_LABEL, fmtDate, fullName } from "../../utils/format";

const toLocal = (d) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};
const blank = () => {
  const s = new Date(Date.now() + 7 * 864e5);
  s.setHours(9, 0, 0, 0);
  const e = new Date(s);
  e.setHours(17);
  return { title: "", description: "", category: "WORKSHOP", location: "", startDate: toLocal(s), endDate: toLocal(e), points: 100, capacity: "", badgeId: "", imageUrl: null, organizerIds: [] };
};

export default function ManageEvents() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(`/events?status=${status}&pageSize=100${q ? `&search=${encodeURIComponent(q)}` : ""}`);
  const badges = useApi("/badges");
  const organizers = useApi("/organizers");
  const [editing, setEditing] = useState(null); // null | 'new' | event
  const [form, setForm] = useState(blank());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const open = (e) => {
    setErrors({});
    if (e === "new") setForm(blank());
    else setForm({ title: e.title, description: e.description, category: e.category, location: e.location || "", startDate: toLocal(e.startDate), endDate: toLocal(e.endDate), points: e.points, capacity: e.capacity || "", badgeId: e.badgeId || "", imageUrl: e.imageUrl, organizerIds: e.organizers.map((o) => o.id) });
    setEditing(e);
  };

  const validate = () => {
    const errs = {};
    if (form.title.trim().length < 3) errs.title = "At least 3 characters";
    if (form.description.trim().length < 10) errs.description = "At least 10 characters";
    if (!form.startDate) errs.startDate = "Required";
    if (!form.endDate || new Date(form.endDate) < new Date(form.startDate)) errs.endDate = "End must be after start";
    const pts = Number(form.points);
    if (!Number.isInteger(pts) || pts < 1 || pts > 10000) errs.points = "Whole number between 1 and 10,000";
    if (form.capacity !== "" && (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 1)) errs.capacity = "Positive whole number";
    setErrors(errs);
    return !Object.keys(errs).length;
  };

  const save = async () => {
    if (!validate()) return;
    setBusy(true);
    const body = { ...form, points: Number(form.points), capacity: form.capacity === "" ? null : Number(form.capacity), badgeId: form.badgeId || null, startDate: new Date(form.startDate).toISOString(), endDate: new Date(form.endDate).toISOString() };
    try {
      if (editing === "new") await api.post("/events", body);
      else await api.put(`/events/${editing.id}`, body);
      toast.success(editing === "new" ? "Event created" : "Event updated");
      setEditing(null);
      reload({ silent: true });
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    setBusy(true);
    try {
      const { action, e } = confirm;
      if (action === "archive") await api.post(`/events/${e.id}/archive`);
      if (action === "restore") await api.post(`/events/${e.id}/restore`);
      if (action === "delete") {
        const r = await api.delete(`/events/${e.id}`);
        if (r.archived) toast(r.message);
      }
      toast.success(action === "delete" ? "Event removed" : action === "archive" ? "Event archived" : "Event restored");
      setConfirm(null);
      reload({ silent: true });
    } catch (x) {
      toast.error(x.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <PageHeader title="Events" description="Create activities, set the points they award and assign organizers." actions={<><SearchInput value={search} onChange={setSearch} placeholder="Search events" className="w-56" /><button className="btn-primary" onClick={() => open("new")}><CalendarPlus className="h-4 w-4" /> New event</button></>} />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "ACTIVE", label: "Active" }, { value: "ARCHIVED", label: "Archived" }, { value: "ALL", label: "All" }]} />
      {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.items.length ? (
        <div className="card"><EmptyState icon={CalendarDays} title="No events" message="Create the first event to start rewarding students." action={<button className="btn-primary" onClick={() => open("new")}>New event</button>} /></div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px]">
              <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Event</th><th className="table-head">Dates</th><th className="table-head">Points</th><th className="table-head">Badge</th><th className="table-head">Organizers</th><th className="table-head">Participants</th><th className="table-head">Status</th><th className="table-head text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-mist-100">
                {data.items.map((e) => (
                  <tr key={e.id} className="hover:bg-mist-50/60">
                    <td className="table-cell"><div className="flex items-center gap-3"><div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg"><EventCover event={e} className="h-10" /></div><div><Link to={`/admin/events/${e.id}`} className="font-medium text-navy-900 hover:text-royal-600">{e.title}</Link><p className="text-xs text-mist-500">{CATEGORY_LABEL[e.category]}</p></div></div></td>
                    <td className="table-cell whitespace-nowrap">{fmtDate(e.startDate)}</td>
                    <td className="table-cell font-display font-bold text-navy-900">{e.points}</td>
                    <td className="table-cell">{e.badge?.name || <span className="text-mist-400">—</span>}</td>
                    <td className="table-cell max-w-[180px]">{e.organizers.map(fullName).join(", ") || <span className="text-amber-600">Unassigned</span>}</td>
                    <td className="table-cell">{e.participantCount}{e.capacity ? ` / ${e.capacity}` : ""}</td>
                    <td className="table-cell"><StatusPill status={e.status} /></td>
                    <td className="table-cell">
                      <div className="flex justify-end gap-1">
                        <Link to={`/admin/events/${e.id}`} className="btn-ghost btn-sm" title="Participants"><Users className="h-4 w-4" /></Link>
                        <button className="btn-ghost btn-sm" title="Edit" onClick={() => open(e)}><Pencil className="h-4 w-4" /></button>
                        {e.status === "ACTIVE" ? <button className="btn-ghost btn-sm" title="Archive" onClick={() => setConfirm({ action: "archive", e })}><Archive className="h-4 w-4" /></button> : <button className="btn-ghost btn-sm" title="Restore" onClick={() => setConfirm({ action: "restore", e })}><ArchiveRestore className="h-4 w-4" /></button>}
                        <button className="btn-ghost btn-sm text-red-600" title="Delete" onClick={() => setConfirm({ action: "delete", e })}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} size="max-w-2xl" title={editing === "new" ? "New event" : "Edit event"} footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy && <Spinner />} {editing === "new" ? "Create event" : "Save changes"}</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          {errors.form && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{errors.form}</p>}
          <div className="sm:col-span-2"><Field label="Title" error={errors.title} htmlFor="et"><input id="et" className="input" value={form.title} onChange={set("title")} /></Field></div>
          <div className="sm:col-span-2"><Field label="Description" error={errors.description} htmlFor="ed"><textarea id="ed" className="input min-h-24" value={form.description} onChange={set("description")} /></Field></div>
          <Field label="Category" htmlFor="ec"><select id="ec" className="input" value={form.category} onChange={set("category")}>{Object.entries(CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Location" htmlFor="el"><input id="el" className="input" value={form.location} onChange={set("location")} /></Field>
          <Field label="Starts" error={errors.startDate} htmlFor="es"><input id="es" type="datetime-local" className="input" value={form.startDate} onChange={set("startDate")} /></Field>
          <Field label="Ends" error={errors.endDate} htmlFor="ee"><input id="ee" type="datetime-local" className="input" value={form.endDate} onChange={set("endDate")} /></Field>
          <Field label="Points awarded" error={errors.points} hint="Organizers cannot change this" htmlFor="ep"><input id="ep" type="number" min="1" max="10000" className="input" value={form.points} onChange={set("points")} /></Field>
          <Field label="Capacity" error={errors.capacity} hint="Leave empty for unlimited" htmlFor="ecap"><input id="ecap" type="number" min="1" className="input" value={form.capacity} onChange={set("capacity")} /></Field>
          <Field label="Badge earned" htmlFor="eb"><select id="eb" className="input" value={form.badgeId} onChange={set("badgeId")}><option value="">No badge</option>{badges.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Cover image"><ImageUpload value={form.imageUrl} onChange={(url) => setForm({ ...form, imageUrl: url })} /></Field>
          <div className="sm:col-span-2">
            <Field label="Organizers">
              <div className="flex flex-wrap gap-2">
                {organizers.data?.map((o) => {
                  const on = form.organizerIds.includes(o.id);
                  return <button type="button" key={o.id} onClick={() => setForm({ ...form, organizerIds: on ? form.organizerIds.filter((x) => x !== o.id) : [...form.organizerIds, o.id] })} className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${on ? "bg-royal-600 text-white ring-royal-600" : "bg-white text-mist-700 ring-mist-200 hover:bg-mist-50"}`}>{fullName(o)}</button>;
                })}
                {!organizers.data?.length && <span className="text-sm text-mist-500">No organizers yet.</span>}
              </div>
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        busy={busy}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
        tone={confirm?.action === "delete" ? "danger" : "primary"}
        title={confirm?.action === "delete" ? "Delete event?" : confirm?.action === "archive" ? "Archive event?" : "Restore event?"}
        confirmLabel={confirm?.action === "delete" ? "Delete" : confirm?.action === "archive" ? "Archive" : "Restore"}
        message={confirm?.action === "delete" ? `"${confirm?.e.title}" will be deleted. If students already registered, it is archived instead so their points history stays traceable.` : confirm?.action === "archive" ? "Archived events are hidden from students. Existing points and credentials are not affected." : "The event will be visible to students again."}
      />
    </div>
  );
}
