import type { JourneyInput } from "../../services/journeys";
import { WeightStepper } from "./WeightStepper";
import { useState } from "react";

import type { FormEvent } from "react";

import {
  ArrowRight,
  CalendarClock,
  CircleDot,
  Flag,
  LoaderCircle,
  Navigation,
  Truck,
} from "lucide-react";

import { LocationAutocomplete } from
  "./LocationAutocomplete";

import type {
  LocationResult,
  TripRequest,
} from "../../types/routes";

interface TripPlannerProps {
  loading?: boolean;
  error?: string | null;
  onSubmit: (
    request: TripRequest,
    journey: JourneyInput,
  ) => void;
}

function defaultDeparture(): string {
  const date = new Date(
    Date.now() + 60 * 60 * 1000,
  );

  const local = new Date(
    date.getTime() -
    date.getTimezoneOffset() * 60000,
  );

  return local.toISOString().slice(0, 16);
}

const intervals = [10, 25, 50] as const;

export function TripPlanner({
  loading = false,
  error = null,
  onSubmit,
}: TripPlannerProps) {
  const [origin, setOrigin] =
    useState<LocationResult | null>(null);

  const [destination, setDestination] =
    useState<LocationResult | null>(null);

  const [departure, setDeparture] =
    useState(defaultDeparture);

  const [weight, setWeight] = useState("");

  const [interval, setInterval] =
    useState<10 | 25 | 50>(25);

  const [validationError, setValidationError] =
    useState<string | null>(null);

  const weightValue = Number(weight);

  const ready =
    Boolean(origin && destination) &&
    Boolean(departure) &&
    weight.trim() !== "" &&
    Number.isFinite(weightValue) &&
    weightValue >= 0 &&
    weightValue <= 200000 &&
    !loading;

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (loading) {
      return;
    }

    setValidationError(null);

    if (!origin || !destination) {
      setValidationError(
        "Select an origin and destination.",
      );

      return;
    }

    if (
      origin.latitude === destination.latitude &&
      origin.longitude === destination.longitude
    ) {
      setValidationError(
        "Origin and destination must differ.",
      );

      return;
    }

    const departureDate = new Date(departure);
    const departureMs = departureDate.getTime();

    if (!Number.isFinite(departureMs)) {
      setValidationError(
        "Enter a valid departure date.",
      );

      return;
    }

    if (departureMs < Date.now() - 300000) {
      setValidationError(
        "Departure cannot be in the past.",
      );

      return;
    }

    if (
      departureMs >
      Date.now() + 5 * 24 * 60 * 60 * 1000
    ) {
      setValidationError(
        "Select a departure within five days.",
      );

      return;
    }

    if (
      weight.trim() === "" ||
      !Number.isFinite(weightValue) ||
      weightValue < 0 ||
      weightValue > 200000
    ) {
      setValidationError(
        "Enter a valid cargo weight in pounds.",
      );

      return;
    }

    const request: TripRequest = {
      origin: {
        latitude: origin.latitude,
        longitude: origin.longitude,
      },

      destination: {
        latitude: destination.latitude,
        longitude: destination.longitude,
      },

      departure_time:
        departureDate.toISOString(),

      load_weight_lb: weightValue,

      checkpoint_interval_miles: interval,
    };

    onSubmit(request, {
      origin: origin.label,
      destination: destination.label,
      departure_time: request.departure_time,
      load_weight_lb: request.load_weight_lb,
      checkpoint_interval_miles: interval,
      notes: "",
    });
  }

  return (
    <section className="dashboard-panel trip-planner">
      <div className="panel-title">
        <Navigation size={19} />

        <div>
          <h2>Trip planner</h2>

          <p>Plan a weather-aware journey</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <LocationAutocomplete
          label="Origin"
          icon={CircleDot}
          placeholder="City or address"
          value={origin}
          disabled={loading}
          onChange={setOrigin}
        />

        <LocationAutocomplete
          label="Destination"
          icon={Flag}
          placeholder="Where to?"
          value={destination}
          disabled={loading}
          onChange={setDestination}
        />

        <div className="planner-field">
          <label htmlFor="departure">
            Departure date & time
          </label>

          <div className="planner-input">
            <CalendarClock size={16} />

            <input
              id="departure"
              type="datetime-local"
              value={departure}
              disabled={loading}
              required
              onChange={(event) =>
                setDeparture(event.target.value)
              }
            />
          </div>

          <span className="planner-field-note">
            Timezone:{" "}
            {Intl.DateTimeFormat()
              .resolvedOptions().timeZone}
          </span>
        </div>

        <div className="planner-field">
          <label htmlFor="cargo-weight">
            Cargo weight
          </label>

          <div className="planner-input">
            <Truck size={16} />

            <input
              id="cargo-weight"
              type="number"
              min={0}
              max={200000}
              step="any"
              value={weight}
              placeholder="Cargo weight"
              disabled={loading}
              required
              onChange={(event) =>
                setWeight(event.target.value)
              }
            />
        <WeightStepper
          value={weight}
          onChange={setWeight}
          disabled={loading}
        />

            <span>lb</span>
          </div>
        </div>

        <div className="planner-field">
          <label>
            Checkpoint interval
          </label>

          <div className="interval-options">
            {intervals.map((value) => (
              <button
                key={value}
                type="button"
                disabled={loading}
                aria-pressed={interval === value}
                className={
                  interval === value
                    ? "active"
                    : ""
                }
                onClick={() =>
                  setInterval(value)
                }
              >
                <span className="interval-number">{value}</span>
                <span className="interval-unit">miles</span>
              </button>
            ))}
          </div>
        </div>

        {(validationError || error) && (
          <div
            className="planner-error"
            role="alert"
          >
            {validationError || error}
          </div>
        )}

        <p className="planner-field-note">
          Successfully analyzed journey plans are automatically
          saved to your private Journey Vault.
        </p>

        <button
          type="submit"
          className="primary-action"
          disabled={!ready}
        >
          {loading ? (
            <>
              <LoaderCircle
                size={17}
                className="spin"
              />
              Analyzing routes...
            </>
          ) : (
            <>
              Analyze routes
              <ArrowRight size={17} />
            </>
          )}
        </button>

        {loading ? (
          <p
            className="planner-field-note"
            role="status"
          >
            Retrieving truck routes and evaluating
            forecast conditions at each checkpoint.
          </p>
        ) : (
          <p className="planner-field-note">
            {ready
              ? "Ready to analyze your journey."
              : !origin || !destination
                ? "Select both locations from the search results."
                : "Complete your departure time and cargo weight."}
          </p>
        )}
      </form>
    </section>
  );
}



