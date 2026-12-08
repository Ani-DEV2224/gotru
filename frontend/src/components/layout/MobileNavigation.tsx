import {
  Navigation,
  Map,
  Route,
  ShieldCheck,
  History,
} from "lucide-react";

export type NavigationSection =
  | "plan"
  | "map"
  | "routes"
  | "risk"
  | "history";

interface Props {
  active: NavigationSection;
  onNavigate: (section: NavigationSection) => void;
}

const sections = [
  { id: "plan", label: "Plan", icon: Navigation },
  { id: "map", label: "Map", icon: Map },
  { id: "routes", label: "Routes", icon: Route },
  { id: "risk", label: "Risk", icon: ShieldCheck },
  { id: "history", label: "History", icon: History },
] as const;

export function MobileNavigation({
  active,
  onNavigate,
}: Props) {
  return (
    <nav
      className="mobile-navigation"
      aria-label="Journey navigation"
    >
      {sections.map((section) => {
        const Icon = section.icon;

        return (
          <button
            key={section.id}
            type="button"
            aria-pressed={active === section.id}
            className={active === section.id ? "active" : ""}
            onClick={() => onNavigate(section.id)}
          >
            <span className="mobile-nav-icon">
              <Icon size={21} strokeWidth={1.8} />
            </span>

            <span>{section.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
