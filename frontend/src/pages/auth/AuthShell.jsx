import { Link } from "react-router-dom";
import { ShieldCheck, Medal, ScrollText, Gift } from "lucide-react";

/** Split-screen wrapper for sign in / sign up. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-royal-600">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold">Campus Rewards</span>
        </div>
        <div className="my-auto max-w-lg">
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] text-white">Show up. Get recognised. Prove it anywhere.</h1>
          <p className="mt-5 text-lg text-white/70">
            Every hackathon, workshop and training you complete earns points and a credential anchored on the blockchain — one QR code away from being verified.
          </p>
          <ul className="mt-10 space-y-4 text-sm text-white/80">
            {[
              [Medal, "Collect badges as you take part in university life"],
              [Gift, "Spend your points on workshops, courses and certificates"],
              [ScrollText, "Share tamper-proof credentials with employers"],
            ].map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10">
                  <Icon className="h-4 w-4 text-royal-200" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        {/* decorative token rings */}
        <svg className="pointer-events-none absolute -right-40 -top-24 h-[520px] w-[520px] opacity-30" viewBox="0 0 200 200" aria-hidden="true">
          {[90, 70, 50, 30].map((r, i) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={i % 2 ? "#7c3aed" : "#2848d6"} strokeWidth="0.6" strokeDasharray={i % 2 ? "2 4" : "0"} />
          ))}
        </svg>
        <p className="text-xs text-white/40">Local development build · Hardhat network</p>
      </section>
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-10 flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900">
              <ShieldCheck className="h-5 w-5 text-white" />
            </span>
            <span className="font-display font-bold">Campus Rewards</span>
          </Link>
          <h2 className="text-3xl font-bold">{title}</h2>
          {subtitle && <p className="mt-2 text-sm text-mist-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-mist-500">{footer}</div>}
        </div>
      </section>
    </div>
  );
}
