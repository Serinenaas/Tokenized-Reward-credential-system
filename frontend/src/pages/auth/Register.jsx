import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "./AuthShell";
import { Field, Spinner } from "../../components/ui";
import { homeFor, useAuth } from "../../context/AuthContext";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", studentNumber: "", department: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = "Enter your first name";
    if (!form.lastName.trim()) errs.lastName = "Enter your last name";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = "At least 8 characters with a letter and a number";
    if (form.confirm !== form.password) errs.confirm = "Passwords do not match";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      const u = await register(payload);
      toast.success("Account created. Your wallet is ready.");
      navigate(homeFor(u.role), { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="We'll set up a blockchain wallet for your points automatically."
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-royal-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{errors.form}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.firstName} htmlFor="fn">
            <input id="fn" className="input" value={form.firstName} onChange={set("firstName")} autoComplete="given-name" />
          </Field>
          <Field label="Last name" error={errors.lastName} htmlFor="ln">
            <input id="ln" className="input" value={form.lastName} onChange={set("lastName")} autoComplete="family-name" />
          </Field>
        </div>
        <Field label="University email" error={errors.email} htmlFor="em">
          <input id="em" type="email" className="input" value={form.email} onChange={set("email")} autoComplete="email" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Student number" hint="Optional" htmlFor="sn">
            <input id="sn" className="input" value={form.studentNumber} onChange={set("studentNumber")} />
          </Field>
          <Field label="Department" hint="Optional" htmlFor="dp">
            <input id="dp" className="input" value={form.department} onChange={set("department")} />
          </Field>
        </div>
        <Field label="Password" error={errors.password} htmlFor="pw">
          <input id="pw" type="password" className="input" value={form.password} onChange={set("password")} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" error={errors.confirm} htmlFor="pw2">
          <input id="pw2" type="password" className="input" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
        </Field>
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner />} {busy ? "Creating your wallet…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
