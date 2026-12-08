import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell from "./AuthShell";
import { Field, Spinner } from "../../components/ui";
import { homeFor, useAuth } from "../../context/AuthContext";

const DEMO = [
  ["Admin", "admin@demo-university.edu", "Admin123!"],
  ["Organizer", "organizer@demo-university.edu", "Organizer123!"],
  ["Student", "student@demo-university.edu", "Student123!"],
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address";
    if (!form.password) errs.password = "Enter your password";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${u.firstName}`);
      const from = location.state?.from;
      navigate(from && from.startsWith(homeFor(u.role)) ? from : homeFor(u.role), { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your university account to continue."
      footer={
        <>
          New student?{" "}
          <Link to="/register" className="font-semibold text-royal-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{errors.form}</p>}
        <Field label="Email" error={errors.email} htmlFor="email">
          <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" error={errors.password} htmlFor="password">
          <input id="password" type="password" autoComplete="current-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner />} Sign in
        </button>
      </form>
      <div className="mt-8 rounded-2xl border border-dashed border-mist-300 p-4">
        <p className="text-xs font-semibold text-mist-600">Demo accounts (local development)</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DEMO.map(([role, email, password]) => (
            <button key={role} type="button" className="btn-secondary btn-sm" onClick={() => setForm({ email, password })}>
              {role}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
