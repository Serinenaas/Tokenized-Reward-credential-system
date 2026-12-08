import { Code2, Wrench, GraduationCap, Trophy, Mic, Sparkles } from "lucide-react";
import { assetUrl } from "../services/api";

const STYLES = {
  HACKATHON: { icon: Code2, from: "#2848d6", to: "#7c3aed" },
  WORKSHOP: { icon: Wrench, from: "#0f1b3d", to: "#2848d6" },
  TRAINING: { icon: GraduationCap, from: "#047857", to: "#0f1b3d" },
  COMPETITION: { icon: Trophy, from: "#7c3aed", to: "#0f1b3d" },
  SEMINAR: { icon: Mic, from: "#223677", to: "#059669" },
  OTHER: { icon: Sparkles, from: "#2f4590", to: "#8b5cf6" },
};

/** Event image, or a generated cover based on the category when none was uploaded. */
export default function EventCover({ event, className = "h-36" }) {
  if (event.imageUrl) return <img src={assetUrl(event.imageUrl)} alt="" className={`w-full object-cover ${className}`} />;
  const s = STYLES[event.category] || STYLES.OTHER;
  const Icon = s.icon;
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})` }}>
      <svg className="absolute inset-0 h-full w-full opacity-[.12]" aria-hidden="true">
        <defs>
          <pattern id={`dots-${event.category}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.5" fill="#fff" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#dots-${event.category})`} />
      </svg>
      <Icon className="absolute -bottom-4 -right-3 h-28 w-28 text-white/15" strokeWidth={1.5} />
      <Icon className="absolute left-5 top-5 h-7 w-7 text-white/90" />
    </div>
  );
}
