import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, X, Layers3 } from "lucide-react";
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
  const [mapHost] = useState(() => {
    const node = document.createElement("div");
    node.className = "persistent-map-host";
    return node;
  });
  const inlineHost = useRef<HTMLDivElement>(null);
  const modalHost = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const target = expanded ? modalHost.current : inlineHost.current;
    const modal = dialog.current;
    if (!target || !modal) return;

    target.appendChild(mapHost);
    if (!expanded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();

    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = previousOverflow;
      openButton.current?.focus();
    };
  }, [expanded, mapHost]);

  return (
    <div className="expandable-map-slot">
      <div className="expandable-map-content">
        <div ref={inlineHost} className="inline-map-host" />
        <button
          ref={openButton}
          type="button"
          className="map-open-overlay"
          onClick={() => setExpanded(true)}
          aria-label="Open full-screen map"
          aria-haspopup="dialog"
          aria-expanded={expanded}
        >
          <Maximize2 size={17} />
          Expand map
        </button>
      </div>

      <dialog
        ref={dialog}
        className="expanded-map-dialog expandable-map"
        aria-label="Expanded geographic map"
        onCancel={(event) => {
          event.preventDefault();
          setExpanded(false);
        }}
      >
        <div className="expanded-map-header">
          <div>
            <Layers3 size={20} />
            <span>
              <strong>GOtru</strong>
              <small>Route intelligence</small>
            </span>
          </div>
          <button
            type="button"
            className="expanded-map-close"
            aria-label="Close expanded map"
            onClick={() => setExpanded(false)}
          >
            <X size={22} />
          </button>
        </div>
        <div ref={modalHost} className="expanded-map-content" />
        {expanded && forecastControls && (
          <div className="expanded-map-forecast">{forecastControls}</div>
        )}
        <div className="expanded-map-footer">
          <button type="button" onClick={() => setExpanded(false)}>
            <Minimize2 size={17} /> Return to dashboard
          </button>
        </div>
      </dialog>
      {createPortal(children, mapHost)}
    </div>
  );
}
