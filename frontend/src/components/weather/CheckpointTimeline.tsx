import { useState } from "react";

import {
  ChevronDown,
  ChevronUp,
  CircleDot,
  CloudRain,
  Flag,
  MapPin,
  Snowflake,
  Waypoints,
  Wind,
} from "lucide-react";

import type {
  RouteCheckpoint,
} from "../../types/routes";

import {
  formatDistance,
  formatETA,
  formatWeather,
} from "../../utils/formatters";

import { RiskBadge } from "../ui/RiskBadge";

interface CheckpointTimelineProps {
  checkpoints: RouteCheckpoint[];
  onCheckpointSelect?: (
    checkpoint: RouteCheckpoint,
  ) => void;
}

export function CheckpointTimeline({
  checkpoints,
  onCheckpointSelect,
}: CheckpointTimelineProps) {
  const [expandedId, setExpandedId] =
    useState<string | null>(null);

  return (
    <section className="dashboard-panel checkpoint-panel">
      <div className="panel-title">
        <MapPin size={19} />

        <div>
          <h2>Checkpoint timeline</h2>

          <p>
            {checkpoints.length > 0
              ? `${checkpoints.length} weather sampling points`
              : "Weather conditions along your route"}
          </p>
        </div>
      </div>

      {checkpoints.length === 0 ? (
        <div className="empty-state">
          <Waypoints size={30} strokeWidth={1.3} />
          <p>No checkpoints available</p>
          <span>
            Forecast conditions and estimated
            arrival times will appear here.
          </span>
        </div>
      ) : (
        <div className="checkpoint-list">
          {checkpoints.map((checkpoint) => {
            const expanded =
              expandedId === checkpoint.id;

            const Icon =
              checkpoint.kind === "origin"
                ? CircleDot
                : checkpoint.kind === "destination"
                  ? Flag
                  : MapPin;

            const title =
              checkpoint.kind === "origin"
                ? "Departure"
                : checkpoint.kind === "destination"
                  ? "Destination"
                  : `Checkpoint ${checkpoint.sequence}`;

            return (
              <article
                key={checkpoint.id}
                className="checkpoint-item"
              >
                <div
                  className={`checkpoint-node risk-${checkpoint.risk.level}`}
                >
                  <Icon size={13} />
                </div>

                <div className="checkpoint-content">
                  <button
                    type="button"
                    className="checkpoint-toggle"
                    aria-expanded={expanded}
                    onClick={() => {
                      setExpandedId(
                        expanded ? null : checkpoint.id,
                      );

                      onCheckpointSelect?.(checkpoint);
                    }}
                  >
                    <div>
                      <strong>{title}</strong>

                      <span className="checkpoint-distance">
                        {formatDistance(
                          checkpoint.distance_miles,
                        )}
                      </span>
                    </div>

                    {expanded ? (
                      <ChevronUp size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>

                  <p className="checkpoint-eta">
                    {formatETA(checkpoint.eta)}
                  </p>

                  <RiskBadge level={checkpoint.risk.level} />

                  {expanded && (
                    <div className="checkpoint-details">
                      <div>
                        <Wind size={14} />
                        <span>Wind</span>

                        <strong>
                          {formatWeather(
                            checkpoint.weather?.wind_mph,
                            "mph",
                          )}
                        </strong>
                      </div>

                      <div>
                        <CloudRain size={14} />
                        <span>Rain</span>

                        <strong>
                          {formatWeather(
                            checkpoint.weather?.rain_in_per_hour,
                            "in/hr",
                            3,
                          )}
                        </strong>
                      </div>

                      <div>
                        <Snowflake size={14} />
                        <span>Snow</span>

                        <strong>
                          {formatWeather(
                            checkpoint.weather?.snow_in_per_hour,
                            "in/hr",
                            3,
                          )}
                        </strong>
                      </div>

                      <ul className="checkpoint-reasons">
                        {checkpoint.risk.reasons.map(
                          (reason, index) => (
                            <li key={index}>{reason}</li>
                          ),
                        )}
                      </ul>

                      <p className="checkpoint-coordinates">
                        {checkpoint.latitude.toFixed(4)},
                        {" "}
                        {checkpoint.longitude.toFixed(4)}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
