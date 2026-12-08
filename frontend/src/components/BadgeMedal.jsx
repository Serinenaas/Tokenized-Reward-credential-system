import { Lock } from "lucide-react";
import DynamicIcon from "./DynamicIcon";
import { assetUrl } from "../services/api";

/**
 * Hexagonal medal used for badges everywhere. Locked badges are drawn in
 * outline only, so the collection reads as a set to complete.
 */
export default function BadgeMedal({ badge, locked = false, size = 72 }) {
  const color = badge?.color || "#4f46e5";
  const id = `g-${badge?.id || badge?.name || "x"}`.replace(/[^a-zA-Z0-9-]/g, "");
  const icon = Math.round(size * 0.36);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={color} stopOpacity={locked ? 0.08 : 1} />
            <stop offset="1" stopColor={locked ? color : "#0f1b3d"} stopOpacity={locked ? 0.04 : 0.95} />
          </linearGradient>
        </defs>
        <path d="M50 4 89 26v48L50 96 11 74V26Z" fill={`url(#${id})`} stroke={locked ? "#cdd3e1" : color} strokeWidth="3" strokeDasharray={locked ? "6 5" : "0"} />
        {!locked && <path d="M50 14 80 31v38L50 86 20 69V31Z" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        {badge?.imageUrl && !locked ? (
          <img src={assetUrl(badge.imageUrl)} alt="" className="rounded-full object-cover" style={{ width: size * 0.52, height: size * 0.52 }} />
        ) : locked ? (
          <Lock style={{ width: icon * 0.8, height: icon * 0.8 }} className="text-mist-400" />
        ) : (
          <DynamicIcon name={badge?.icon} style={{ width: icon, height: icon }} className="text-white" strokeWidth={2.2} />
        )}
      </div>
    </div>
  );
}
