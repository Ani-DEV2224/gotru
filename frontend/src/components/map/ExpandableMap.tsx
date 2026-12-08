import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Maximize2, Minimize2, Layers3 } from "lucide-react";
import "./ExpandableMap.css";

interface ExpandableMapProps {
  children: ReactNode;
  forecastControls?: ReactNode;
}

export function ExpandableMap({
  children,
  forecastControls,
}: ExpandableMapProps) {
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasExpanded = useRef(false);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;

    // The map stays mounted inside this same dialog at all times.
    // Only the dialog's presentation changes; its WebGL canvas is never moved.
    if (modal.open) modal.close();

    if (!expanded) {
      modal.setAttribute("open", "");
      if (wasExpanded.current) {
        openButton.current?.focus();
        wasExpanded.current = false;
      }
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    wasExpanded.current = true;
    closeButton.current?.focus();

    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [expanded]);

  return (
    <div className="expandable-map-slot">
      <dialog
        ref={dialog}
        className={`gotru-map-dialog${expanded ? " is-expanded" : ""}`}
        aria-label={expanded ? "Expanded geographic map" : "Geographic route map"}
        onCancel={(event) => {
          event.preventDefault();
          setExpanded(false);
        }}
      >
        {expanded && (
          <div className="expanded-map-header">
            <div>
              <Layers3 size={20} />
              <span>
                <strong>GOtru</strong>
                <small>Route intelligence</small>
              </span>
            </div>
            <button
              ref={closeButton}
              type="button"
              className="expanded-map-close"
              aria-label="Close expanded map"
              onClick={() => setExpanded(false)}
            >
              <Minimize2 size={17} /> Return to dashboard
            </button>
          </div>
        )}

        <div key="persistent-map" className="expanded-map-content">
          {children}
          {!expanded && (
            <button
              ref={openButton}
              type="button"
              className="map-open-overlay"
              aria-label="Open full-screen map"
              aria-haspopup="dialog"
              onClick={() => setExpanded(true)}
            >
              <Maximize2 size={17} /> Expand map
            </button>
          )}
        </div>

        {expanded && forecastControls && (
          <div className="expanded-map-forecast">{forecastControls}</div>
        )}
      </dialog>
    </div>
  );
}
