import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import {
  Maximize2,
  Minimize2,
  X,
  Layers3,
} from "lucide-react";

interface ExpandableMapProps {
  children: ReactNode;
  forecastControls?: ReactNode;
}

export function ExpandableMap({
  children,
  forecastControls,
}: ExpandableMapProps) {
  const [expanded, setExpanded] = useState(false);

  const openButton = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    if (!expanded && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      openButton.current?.focus();
    }
  }, [expanded]);
  const closeButton = useRef<HTMLButtonElement>(null);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    restoreFocusRef.current = true;
    closeButton.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(false);
      }

      if (event.key === "Tab") {
        const elements = Array.from(
          container.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]',
          ) ?? [],
        ).filter(
          (element) => element.getClientRects().length > 0,
        );

        const first = elements[0];
        const last = elements[elements.length - 1];

        if (
          event.shiftKey &&
          document.activeElement === first
        ) {
          event.preventDefault();
          last?.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );

    };
  }, [expanded]);

  return (
    <div className="expandable-map-slot">
      {expanded && (
        <div
          className="expanded-map-backdrop"
          aria-hidden="true"
        />
      )}

      <div
        ref={container}
        className={
          expanded
            ? "expandable-map is-expanded"
            : "expandable-map"
        }
        role={expanded ? "dialog" : undefined}
        aria-modal={expanded || undefined}
        aria-label={
          expanded ? "Expanded geographic map" : undefined
        }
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
              <X size={22} />
            </button>
          </div>
        )}

        <div className="expandable-map-content">
          {children}

          {!expanded && (
            <button
              ref={openButton}
              type="button"
              className="map-open-overlay"
              onClick={() => setExpanded(true)}
              aria-label="Open full-screen map"
            >
              <span>
                <Maximize2 size={17} />
                Tap to expand map
              </span>
            </button>
          )}
        </div>

        {expanded && forecastControls && (
          <div className="expanded-map-forecast">
            {forecastControls}
          </div>
        )}

        {expanded && (
          <div className="expanded-map-footer">
            <button
              type="button"
              onClick={() => setExpanded(false)}
            >
              <Minimize2 size={17} />
              Return to dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


