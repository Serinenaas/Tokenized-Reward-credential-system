import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Pencil, Trash2, Gift } from "lucide-react";
import api, { assetUrl } from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { ConfirmDialog, EmptyState, ErrorState, Field, Loader, Modal, PageHeader, Spinner, StatusPill } from "../../components/ui";
import DynamicIcon, { ICON_CHOICES } from "../../components/DynamicIcon";
import ImageUpload from "../../components/ImageUpload";

const EMPTY = { name: "", description: "", pointsCost: 200, quantity: 10, icon: "Gift", imageUrl: null, isActive: true };

export default function ManageRewards() {
  const { data, loading, error, reload } = useApi("/rewards?all=true");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const open = (r) => {
    setErrors({});
    setForm(r === "new" ? EMPTY : { name: r.name, description: r.description, pointsCost: r.pointsCost, quantity: r.quantity, icon: r.icon, imageUrl: r.imageUrl, isActive: r.isActive });
    setEditing(r);
  };

  const save = async () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = "At least 2 characters";
    if (form.description.trim().length < 5) errs.description = "At least 5 characters";
    if (!Number.isInteger(Number(form.pointsCost)) || Number(form.pointsCost) < 1) errs.pointsCost = "Whole number, at least 1";
    if (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 0) errs.quantity = "Whole number, 0 or more";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const body = { ...form, pointsCost: Number(form.pointsCost), quantity: Number(form.quantity) };
    try {
      if (editing === "new") await api.post("/rewards", body);
      else await api.put(`/rewards/${editing.id}`, body);
      toast.success(editing === "new" ? "Reward created" : "Reward updated");
      setEditing(null);
      reload({ silent: true });
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const r = await api.delete(`/rewards/${del.id}`);
      toast.success(r.deactivated ? "Reward deactivated (it has redemptions)" : "Reward deleted");
      setDel(null);
      reload({ silent: true });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Rewards" description="What students can spend their points on." actions={<button className="btn-primary" onClick={() => open("new")}><Plus className="h-4 w-4" /> New reward</button>} />
      {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <div className="card"><EmptyState icon={Gift} title="No rewards yet" message="Create rewards so students can redeem their points." /></div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-mist-200 bg-mist-50"><tr><th className="table-head">Reward</th><th className="table-head">Points required</th><th className="table-head">Available</th><th className="table-head">Redeemed</th><th className="table-head">Status</th><th className="table-head text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-mist-100">
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className="table-cell"><div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50 text-violet-600">{r.imageUrl ? <img src={assetUrl(r.imageUrl)} alt="" className="h-full w-full object-cover" /> : <DynamicIcon name={r.icon} fallback="Gift" className="h-5 w-5" />}</span><div><p className="font-medium text-navy-900">{r.name}</p><p className="line-clamp-1 max-w-xs text-xs text-mist-500">{r.description}</p></div></div></td>
                    <td className="table-cell font-display font-bold text-navy-900">{r.pointsCost}</td>
                    <td className={`table-cell ${r.quantity === 0 ? "font-semibold text-red-600" : ""}`}>{r.quantity}</td>
                    <td className="table-cell">{r._count.redemptions}</td>
                    <td className="table-cell"><StatusPill status={r.isActive ? "ACTIVE" : "INACTIVE"} label={r.isActive ? "Active" : "Hidden"} /></td>
                    <td className="table-cell"><div className="flex justify-end gap-1"><button className="btn-ghost btn-sm" onClick={() => open(r)} title="Edit"><Pencil className="h-4 w-4" /></button><button className="btn-ghost btn-sm text-red-600" onClick={() => setDel(r)} title="Delete"><Trash2 className="h-4 w-4" /></button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "New reward" : "Edit reward"} footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>{busy && <Spinner />} {editing === "new" ? "Create reward" : "Save changes"}</button></>}>
        <div className="space-y-4">
          {errors.form && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p>}
          <Field label="Name" error={errors.name} htmlFor="rn"><input id="rn" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Description" error={errors.description} htmlFor="rd"><textarea id="rd" className="input min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Points required" error={errors.pointsCost} htmlFor="rp"><input id="rp" type="number" min="1" className="input" value={form.pointsCost} onChange={(e) => setForm({ ...form, pointsCost: e.target.value })} /></Field>
            <Field label="Available quantity" error={errors.quantity} htmlFor="rq"><input id="rq" type="number" min="0" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
          </div>
          <Field label="Icon"><div className="flex flex-wrap gap-1.5">{ICON_CHOICES.map((i) => <button type="button" key={i} onClick={() => setForm({ ...form, icon: i })} className={`grid h-9 w-9 place-items-center rounded-lg ring-1 ${form.icon === i ? "bg-royal-600 text-white ring-royal-600" : "bg-white text-mist-600 ring-mist-200"}`} aria-label={i}><DynamicIcon name={i} className="h-4 w-4" /></button>)}</div></Field>
          <Field label="Image (optional)"><ImageUpload value={form.imageUrl} onChange={(url) => setForm({ ...form, imageUrl: url })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-royal-600" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Visible in the student rewards store</label>
        </div>
      </Modal>
      <ConfirmDialog open={Boolean(del)} title="Delete reward?" message={`"${del?.name}" will be deleted. If it has already been redeemed, it is hidden instead to keep the history.`} confirmLabel="Delete" tone="danger" busy={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
