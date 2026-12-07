import { useId, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import {
  CheckCircle2,
  LoaderCircle,
  MapPin,
  X,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import { useDebounce } from "../../hooks/useDebounce";
import { searchLocations } from "../../services/routes";

import type {
  LocationResult,
} from "../../types/routes";

interface LocationAutocompleteProps {
  label: string;
  placeholder: string;
  icon: LucideIcon;
  value: LocationResult | null;
  disabled?: boolean;
  onChange: (location: LocationResult | null) => void;
}

export function LocationAutocomplete({
  label,
  placeholder,
  icon: Icon,
  value,
  disabled = false,
  onChange,
}: LocationAutocompleteProps) {
  const inputId = useId();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const [activeIndex, setActiveIndex] =
    useState(-1);

  const debouncedQuery = useDebounce(
    query.trim(),
    400,
  );

  const searchEnabled =
    open &&
    !value &&
    !disabled &&
    debouncedQuery.length >= 3 &&
    query.trim() === debouncedQuery;

  const search = useQuery({
    queryKey: [
      "location-search",
      debouncedQuery,
    ],

    queryFn: ({ signal }) =>
      searchLocations(
        debouncedQuery,
        signal,
      ),

    enabled: searchEnabled,
    staleTime: 300000,
    retry: false,
  });

  const results =
    searchEnabled ? search.data ?? [] : [];

  function selectLocation(
    location: LocationResult,
  ) {
    onChange(location);
    setQuery(location.label);
    setOpen(false);
    setActiveIndex(-1);
  }

  function clearLocation() {
    onChange(null);
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
  }

  return (
    <div className="location-autocomplete">
      <label htmlFor={inputId}>
        {label}
      </label>

      <div className="location-input-wrapper">
        <Icon
          size={16}
          className="location-input-icon"
        />

        <input
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && !value}
          aria-controls={`${inputId}-results`}
          aria-activedescendant={
            open && activeIndex >= 0 &&
            results[activeIndex]
              ? `${inputId}-option-${activeIndex}`
              : undefined
          }
          type="text"
          autoComplete="off"
          placeholder={placeholder}
          value={value?.label ?? query}
          disabled={disabled}
          onFocus={() => {
            if (!value) {
              setOpen(true);
            }
          }}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            onChange(null);
            setQuery(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              return;
            }

            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);

              setActiveIndex((current) =>
                Math.min(
                  current + 1,
                  results.length - 1,
                ),
              );
            }

            if (event.key === "ArrowUp") {
              event.preventDefault();

              setActiveIndex((current) =>
                Math.max(0, current - 1),
              );
            }

            if (
              event.key === "Enter" &&
              open &&
              !value
            ) {
              event.preventDefault();

              if (results[activeIndex]) {
                selectLocation(
                  results[activeIndex],
                );
              }
            }
          }}
        />

        {searchEnabled && search.isFetching && (
          <LoaderCircle
            size={15}
            className="spin location-search-loader"
          />
        )}

        {value && (
          <CheckCircle2
            size={15}
            className="location-verified"
          />
        )}

        {(value || query) && (
          <button
            type="button"
            className="location-clear"
            aria-label={`Clear ${label}`}
            disabled={disabled}
            onClick={clearLocation}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open &&
        !value &&
        query.trim().length >= 3 && (
          <div
            id={`${inputId}-results`}
            role="listbox"
            aria-label={`${label} suggestions`}
            className="location-results"
          >
            {(!searchEnabled ||
              search.isFetching) && (
              <div
                className="location-result-message"
                role="status"
              >
                Searching locations...
              </div>
            )}

            {searchEnabled && search.isError && (
              <div
                className="location-result-message error"
                role="alert"
              >
                {search.error.message}
              </div>
            )}

            {searchEnabled &&
              search.isSuccess &&
              results.length === 0 && (
                <div className="location-result-message">
                  No matching locations found.
                </div>
              )}

            {results.map((location, index) => (
              <button
                key={location.id}
                id={`${inputId}-option-${index}`}
                role="option"
                aria-selected={
                  activeIndex === index
                }
                type="button"
                className={[
                  "location-result",
                  activeIndex === index
                    ? "active"
                    : "",
                ].join(" ")}
                onMouseDown={(event) =>
                  event.preventDefault()
                }
                onClick={() =>
                  selectLocation(location)
                }
              >
                <MapPin size={16} />

                <span>{location.label}</span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}
