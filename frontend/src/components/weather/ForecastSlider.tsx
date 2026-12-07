import {
  CloudSun,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";

interface ForecastSliderProps {
  hour: number;
  maxHour: number;
  timestamp?: string;
  playing: boolean;
  visible: boolean;
  disabled: boolean;
  unavailablePoints?: number;
  onHourChange: (hour: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onVisibilityChange: (visible: boolean) => void;
}

export function ForecastSlider({
  hour,
  maxHour,
  timestamp,
  playing,
  visible,
  disabled,
  unavailablePoints = 0,
  onHourChange,
  onPlayingChange,
  onVisibilityChange,
}: ForecastSliderProps) {
  const formattedTime = timestamp
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
        timeZoneName: "short",
      }).format(new Date(timestamp))
    : "No forecast loaded";

  return (
    <section className="forecast-panel">
      <div className="forecast-toolbar">
        <div className="panel-title">
          <CloudSun size={19} />

          <div>
            <h2>Weather forecast timeline</h2>
            <p>{formattedTime}</p>
          </div>
        </div>

        <span className="forecast-hour">
          +{hour}h
        </span>
      </div>

      <div className="forecast-controls">
        <button
          type="button"
          className="forecast-control play-control"
          disabled={disabled}
          aria-label={
            playing ? "Pause forecast" : "Play forecast"
          }
          onClick={() => onPlayingChange(!playing)}
        >
          {playing ? (
            <Pause size={16} />
          ) : (
            <Play size={16} />
          )}
        </button>

        <button
          type="button"
          className="forecast-control"
          disabled={disabled}
          aria-label="Reset forecast"
          onClick={() => {
            onPlayingChange(false);
            onHourChange(0);
          }}
        >
          <RotateCcw size={16} />
        </button>

        <input
          type="range"
          min={0}
          max={maxHour}
          step={1}
          value={hour}
          disabled={disabled}
          aria-label="Forecast hour"
          onChange={(event) => {
            onPlayingChange(false);
            onHourChange(Number(event.target.value));
          }}
        />

        <button
          type="button"
          className="forecast-control"
          disabled={disabled}
          aria-label={
            visible ? "Hide weather" : "Show weather"
          }
          aria-pressed={visible}
          onClick={() => onVisibilityChange(!visible)}
        >
          {visible ? (
            <Eye size={16} />
          ) : (
            <EyeOff size={16} />
          )}
        </button>
      </div>

      <div className="forecast-ticks">
        <span>0h</span>
        <span>+12h</span>
        <span>+24h</span>
        <span>+36h</span>
        <span>+48h</span>
      </div>

      {unavailablePoints > 0 && (
        <p className="forecast-warning">
          Forecast unavailable at {unavailablePoints}
          {" "}location(s).
        </p>
      )}

      {disabled && (
        <p className="muted-note">
          Load weather forecasts to activate the timeline.
        </p>
      )}
    </section>
  );
}
