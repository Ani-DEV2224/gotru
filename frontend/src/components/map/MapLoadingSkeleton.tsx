import {
  LoaderCircle,
  Map,
} from "lucide-react";

export function MapLoadingSkeleton() {
  return (
    <div
      className="route-map map-loading-skeleton"
      role="status"
      aria-live="polite"
    >
      <div className="map-skeleton-grid" />

      <div className="map-skeleton-content">
        <div className="map-skeleton-icon">
          <Map size={29} />
        </div>

        <strong>Initializing geographic map</strong>

        <p>Preparing the route intelligence engine</p>

        <LoaderCircle
          size={20}
          className="spin"
        />
      </div>
    </div>
  );
}
