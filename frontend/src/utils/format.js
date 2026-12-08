export const fmtDate = (d, opts = {}) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...opts }) : "—");
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
export const fmtNum = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("en-US"));
export const shortHash = (h, n = 6) => (h ? `${h.slice(0, n + 2)}…${h.slice(-4)}` : "—");
export const fullName = (u) => (u ? `${u.firstName} ${u.lastName}` : "—");
export const initials = (u) => (u ? `${u.firstName?.[0] || ""}${u.lastName?.[0] || ""}`.toUpperCase() : "?");

export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days} d ago`;
  return fmtDate(d);
}

export const CATEGORY_LABEL = { HACKATHON: "Hackathon", WORKSHOP: "Workshop", TRAINING: "Training", COMPETITION: "Competition", SEMINAR: "Seminar", OTHER: "Other" };

export function eventPhase(e) {
  const now = Date.now();
  if (new Date(e.endDate).getTime() < now) return "Past";
  if (new Date(e.startDate).getTime() > now) return "Upcoming";
  return "Happening now";
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
