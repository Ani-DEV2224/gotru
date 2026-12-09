import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  analyzeTrip,
  searchLocations,
} from "../services/routes";

import { neonHeaders } from "../services/neonAuth";

vi.mock("../services/driverAccounts", () => ({ DRIVER_ACCOUNTS: true, csrfHeaders: () => ({}) }));
vi.mock("../services/neonAuth", () => ({ neonHeaders: vi.fn(async () => ({ Authorization: "Bearer test-token" })) }));

import type { TripRequest } from "../types/routes";

const request: TripRequest = {
  origin: {
    latitude: 41.8781,
    longitude: -87.6298,
  },
  destination: {
    latitude: 42.3314,
    longitude: -83.0458,
  },
  departure_time: "2026-12-08T12:00:00Z",
  load_weight_lb: 35000,
  checkpoint_interval_miles: 25,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Location search API", () => {
  it("returns provider location results", async () => {
    const results = [
      {
        id: "test-location",
        label: "Chicago, Illinois, USA",
        latitude: 41.8781,
        longitude: -87.6298,
      },
    ];

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ results }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    const response = await searchLocations("Chicago");

    expect(response).toEqual(results);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      String(fetchMock.mock.calls[0][0]),
    ).toContain("/locations/search/");

    expect(
      String(fetchMock.mock.calls[0][0]),
    ).toContain("Chicago");
  });

  it("handles an empty location result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ results: [] }),
          { status: 200 },
        ),
      ),
    );

    expect(
      await searchLocations("Unknown location"),
    ).toEqual([]);
  });

  it("reports unavailable routing credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: "Routing provider unavailable.",
          }),
          { status: 503 },
        ),
      ),
    );

    await expect(
      searchLocations("Chicago"),
    ).rejects.toThrow("Routing provider unavailable.");
  });
});

describe("Journey analysis API", () => {
  it("submits the correct journey request", async () => {
    const result = {
      departure_time: request.departure_time,
      load_weight_lb: 35000,
      checkpoint_interval_miles: 25,
      route_count: 0,
      routes: [],
      weather_provider: "Open-Meteo",
      recommendation: {
        recommended_route_id: null,
        ranked_route_ids: [],
        excluded_route_ids: [],
        weather_unavailable_route_ids: [],
        explanation: "Test response",
      },
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify(result),
        { status: 200 },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    expect(await analyzeTrip(request)).toEqual(result);

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/routes/analyze/");

    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer test-token");
    expect(neonHeaders).toHaveBeenCalled();

    expect(JSON.parse(options.body)).toEqual(request);
  });

  it("handles validation errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: "Invalid journey request.",
          }),
          { status: 400 },
        ),
      ),
    );

    await expect(
      analyzeTrip(request),
    ).rejects.toThrow("Invalid journey request.");
  });

  it("handles provider failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: "Weather provider unavailable.",
          }),
          { status: 502 },
        ),
      ),
    );

    await expect(
      analyzeTrip(request),
    ).rejects.toThrow("Weather provider unavailable.");
  });

  it("handles network connectivity failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(
        new TypeError("Failed to fetch"),
      ),
    );

    await expect(
      analyzeTrip(request),
    ).rejects.toThrow();
  });
});
