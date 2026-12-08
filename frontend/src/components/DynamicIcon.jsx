import {
  Award, Trophy, Medal, Star, Code2, Terminal, Brain, BarChart3, Wrench, Rocket, Lightbulb, Users, BookOpen,
  GraduationCap, Ticket, Gift, MonitorPlay, ScrollText, Shield, Sparkles, Flame, Target,
} from "lucide-react";

// Icons that admins can pick for badges and rewards (stored by name in the database).
const ICONS = { Award, Trophy, Medal, Star, Code2, Terminal, Brain, BarChart3, Wrench, Rocket, Lightbulb, Users, BookOpen, GraduationCap, Ticket, Gift, MonitorPlay, ScrollText, Shield, Sparkles, Flame, Target };

export const ICON_CHOICES = Object.keys(ICONS);

/** Render a badge/reward icon from its stored name. */
export default function DynamicIcon({ name, fallback = "Award", ...props }) {
  const Cmp = ICONS[name] || ICONS[fallback] || Award;
  return <Cmp {...props} />;
}
