import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, UserCog, CalendarDays, Award, Gift, ClipboardCheck, Link2, Settings, LogOut, Menu, X, Bell,
  Trophy, Medal, Store, ScrollText, History, UserCircle, ShieldCheck, ChevronDown, ListChecks, Receipt,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { useApi } from "../hooks/useApi";
import { Avatar } from "../components/ui";
import { fullName, timeAgo } from "../utils/format";

const NAV = {
  ADMIN: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/students", label: "Students", icon: Users },
    { to: "/admin/organizers", label: "Organizers", icon: UserCog },
    { to: "/admin/events", label: "Events", icon: CalendarDays },
    { to: "/admin/verification", label: "Verification", icon: ClipboardCheck },
    { to: "/admin/badges", label: "Badges", icon: Award },
    { to: "/admin/rewards", label: "Rewards", icon: Gift },
    { to: "/admin/redemptions", label: "Redemptions", icon: Receipt },
    { to: "/admin/credentials", label: "Credentials", icon: ScrollText },
    { to: "/admin/transactions", label: "Blockchain", icon: Link2 },
    { to: "/admin/settings", label: "Settings", icon: Settings },
  ],
  ORGANIZER: [
    { to: "/organizer", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/organizer/events", label: "My events", icon: CalendarDays },
    { to: "/organizer/participants", label: "Participants", icon: ListChecks },
    { to: "/organizer/history", label: "Verification history", icon: History },
    { to: "/organizer/profile", label: "Profile", icon: UserCircle },
  ],
  STUDENT: [
    { to: "/student", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/student/events", label: "Events", icon: CalendarDays },
    { to: "/student/achievements", label: "Achievements", icon: Trophy },
    { to: "/student/badges", label: "Badges", icon: Medal },
    { to: "/student/rewards", label: "Rewards store", icon: Store },
    { to: "/student/credentials", label: "Credentials", icon: ScrollText },
    { to: "/student/points", label: "Points history", icon: History },
    { to: "/student/profile", label: "Profile", icon: UserCircle },
  ],
};

const ROLE_LABEL = { ADMIN: "Administrator", ORGANIZER: "Organizer", STUDENT: "Student" };

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-royal-600">
        <ShieldCheck className="h-5 w-5 text-white" />
      </span>
      <div className="leading-tight">
        <p className="font-display text-[15px] font-bold text-white">Campus Rewards</p>
        <p className="text-[11px] text-white/50">Rewards and credentials</p>
      </div>
    </div>
  );
}

function ChainStatus() {
  const { data } = useApi("/blockchain/status");
  if (!data) return null;
  const ok = data.connected && data.contractDeployed;
  return (
    <div className={`hidden items-center gap-2 rounded-full px-3 py-1 text-xs font-medium md:flex ${ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`} title={ok ? `Contract ${data.contractAddress}` : data.error || "Contract not deployed"}>
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-500" : "bg-red-500"}`} />
      {ok ? `Chain ${data.chainId} · block ${data.blockNumber}` : "Blockchain offline"}
    </div>
  );
}

function useOutside(ref, onOut) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onOut();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onOut]);
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const { data, reload } = useApi("/users/me/notifications");
  useOutside(ref, () => setOpen(false));
  useEffect(() => {
    const t = setInterval(() => reload({ silent: true }), 30000);
    return () => clearInterval(t);
  }, [reload]);

  const markAll = async () => {
    await api.post("/users/me/notifications/read", {});
    reload({ silent: true });
  };

  const openItem = async (n) => {
    if (!n.read) await api.post("/users/me/notifications/read", { id: n.id }).catch(() => {});
    setOpen(false);
    reload({ silent: true });
    if (n.link) navigate(n.link);
  };

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative h-10 w-10 !p-0" onClick={() => setOpen((v) => !v)} aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {data?.unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">{data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 animate-pop overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-mist-200 px-4 py-3">
            <p className="font-display font-semibold">Notifications</p>
            {data?.unread > 0 && (
              <button className="text-xs font-semibold text-royal-600 hover:underline" onClick={markAll}>
                Mark all as read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {!data?.items?.length && <p className="px-4 py-8 text-center text-sm text-mist-500">You're all caught up.</p>}
            {data?.items?.map((n) => (
              <button key={n.id} onClick={() => openItem(n)} className={`block w-full border-b border-mist-100 px-4 py-3 text-left hover:bg-mist-50 ${n.read ? "" : "bg-royal-50/50"}`}>
                <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                  {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />} {n.title}
                </p>
                <p className="mt-0.5 text-xs text-mist-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-mist-400">{timeAgo(n.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  useOutside(ref, () => setOpen(false));
  const profilePath = { ADMIN: "/admin/settings", ORGANIZER: "/organizer/profile", STUDENT: "/student/profile" }[user.role];
  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-mist-100" onClick={() => setOpen((v) => !v)} aria-label="Account menu">
        <Avatar user={user} />
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-semibold leading-tight text-navy-900">{fullName(user)}</span>
          <span className="block text-xs text-mist-500">{ROLE_LABEL[user.role]}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-mist-400" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-56 animate-pop overflow-hidden rounded-2xl border border-mist-200 bg-white p-1.5 shadow-lift">
          <p className="truncate px-3 py-2 text-xs text-mist-500">{user.email}</p>
          <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-mist-100" onClick={() => { setOpen(false); navigate(profilePath); }}>
            <UserCircle className="h-4 w-4" /> {user.role === "ADMIN" ? "Settings & profile" : "My profile"}
          </button>
          <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" onClick={() => { logout(); navigate("/login"); }}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const nav = NAV[user.role] || [];
  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 px-3 py-5">
      <Logo />
      <nav className="mt-8 flex-1 space-y-0.5 overflow-y-auto" aria-label="Main">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`h-[18px] w-[18px] ${isActive ? "text-royal-200" : ""}`} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <button onClick={() => { logout(); navigate("/login"); }} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white">
        <LogOut className="h-[18px] w-[18px]" /> Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-72 animate-pop">
            {sidebar}
            <button className="absolute right-3 top-5 rounded-lg p-1.5 text-white/70 hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-mist-200 bg-white/85 px-4 backdrop-blur sm:px-6">
          <button className="btn-ghost h-10 w-10 !p-0 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <ChainStatus />
          <Notifications />
          <ProfileMenu />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
