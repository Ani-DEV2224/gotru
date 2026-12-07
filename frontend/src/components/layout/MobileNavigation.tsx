import { useState } from "react";

import {
  Navigation,
  Map,
  Route,
  ShieldCheck,
} from "lucide-react";

const sections = [
  {
    id: "plan",
    label: "Plan",
    selector: ".trip-planner",
    icon: Navigation,
  },
  {
    id: "map",
    label: "Map",
    selector: ".map-panel",
    icon: Map,
  },
  {
    id: "routes",
    label: "Routes",
    selector: "#mobile-route-comparison",
    icon: Route,
  },
  {
    id: "risk",
    label: "Risk",
    selector: ".intelligence-column",
    icon: ShieldCheck,
  },
];

export function MobileNavigation() {
  const [active, setActive] = useState("plan");

  function navigate(id: string, selector: string) {
    const section = document.querySelector(selector);

    if (!section) {
      return;
    }

    setActive(id);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    section.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
  }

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
            className={
              active === section.id ? "active" : ""
            }
            onClick={() =>
              navigate(section.id, section.selector)
            }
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
