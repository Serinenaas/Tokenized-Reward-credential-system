import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Pencil, Trash2, Medal } from "lucide-react";
import api from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { ConfirmDialog, EmptyState, ErrorState, Field, Loader, Modal, PageHeader, Spinner } from "../../components/ui";
import BadgeMedal from "../../components/BadgeMedal";
import DynamicIcon, { ICON_CHOICES } from "../../components/DynamicIcon";
import ImageUpload from "../../components/ImageUpload";

const CATS = { PARTICIPATION: "Participation", SKILL: "Skill", ACHIEVEMENT: "Achievement", EXCELLENCE: "Excellence" };
const COLORS = ["#2848d6", "#7c3aed", "#059669", "#db2777", "#d97706", "#0891b2", "#0f1b3d"];
const EMPTY = { name: "", description: "", category: "PARTICIPATION", requirement: "", icon: "Award", color: "#2848d6", imageUrl: null };

export default function ManageBadges() {
  const { data, loading, error, reload } = useApi("/badges");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const open = (b) => {
    setErrors({});
    setForm(b === "new" ? EMPTY : { name: b.name, description: b.description, category: b.category, requirement: b.requirement, icon: b.icon, color: b.color, imageUrl: b.imageUrl });
    setEditing(b);
  };

  const save = async () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = "At least 2 characters";
    if (form.description.trim().length < 5) errs.description = "At least 5 characters";
    if (form.requirement.trim().length < 3) errs.requirement = "Describe how to earn it";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (editing === "new") await api.post("/badges", form);
      else await api.put(`/badges/${editing.id}`, form);
      toast.success(editing === "new" ? "Badge created" : "Badge updated");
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
      await api.delete(`/badges/${del.id}`);
      toast.success("Badge deleted");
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
      <PageHeader title="Badges" description="Badges are earned through events or awarded manually from a student's profile." actions={<button className="btn-primary" onClick={() => open("new")}><Plus className="h-4 w-4" /> New badge</button>} />
      {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <div className="card"><EmptyState icon={Medal} title="No badges yet" message="Create badges and link them to events." /></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((b) => (
            <article key={b.id} className="card flex gap-4 p-5">
              <BadgeMedal badge={b} size={72} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-violet-600">{CATS[b.category]}</p>
                <h3 className="font-bold leading-snug">{b.name}</h3>
                <p className="mt-1 text-sm text-mist-600">{b.description}</p>
                <p className="mt-2 text-xs text-mist-500"><span className="font-semibold text-mist-700">Requirement:</span> {b.requirement}</p>
                <p className="mt-1 text-xs text-mist-500">{b._count.studentBadges} earned{b.events.length ? `, linked to ${b.events.map((e) => e.title).join(", ")}` : ""}</p>
                <div className="mt-3 flex gap-1.5">
                  <button className="btn-secondary btn-sm" onClick={() => open(b)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  <button className="btn-danger btn-sm" onClick={() => setDel(b)} disabled={b._count.studentBadges > 0} title={b._count.studentBadges > 0 ? "Already earned by students" : ""}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "New badge" : "Edit badge"} size="max-w-2xl" footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={save}>{busy && <Spinner />} {editing === "new" ? "Create badge" : "Save changes"}</button></>}>
        <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            {errors.form && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p>}
            <Field label="Name" error={errors.name} htmlFor="bn"><input id="bn" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Description" error={errors.description} htmlFor="bd"><textarea id="bd" className="input min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Achievement requirement" error={errors.requirement} htmlFor="br"><input id="br" className="input" value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value })} placeholder="e.g. Attend any workshop" /></Field>
            <Field label="Category" htmlFor="bc"><select id="bc" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{Object.entries(CATS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Icon">
              <div className="flex flex-wrap gap-1.5">
                {ICON_CHOICES.map((i) => <button type="button" key={i} onClick={() => setForm({ ...form, icon: i })} className={`grid h-9 w-9 place-items-center rounded-lg ring-1 ${form.icon === i ? "bg-royal-600 text-white ring-royal-600" : "bg-white text-mist-600 ring-mist-200 hover:bg-mist-50"}`} aria-label={i}><DynamicIcon name={i} className="h-4 w-4" /></button>)}
              </div>
            </Field>
            <Field label="Color">
              <div className="flex gap-2">{COLORS.map((c) => <button type="button" key={c} onClick={() => setForm({ ...form, color: c })} className={`h-8 w-8 rounded-full ring-2 ring-offset-2 ${form.color === c ? "ring-navy-900" : "ring-transparent"}`} style={{ background: c }} aria-label={c} />)}</div>
            </Field>
            <Field label="Custom image (optional, replaces the icon)"><ImageUpload value={form.imageUrl} onChange={(url) => setForm({ ...form, imageUrl: url })} /></Field>
          </div>
          <div className="flex flex-col items-center gap-2 sm:pt-6"><BadgeMedal badge={form} size={120} /><p className="text-xs text-mist-500">Preview</p></div>
        </div>
      </Modal>
      <ConfirmDialog open={Boolean(del)} title="Delete badge?" message={`"${del?.name}" will be removed and unlinked from its events.`} confirmLabel="Delete" tone="danger" busy={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}
