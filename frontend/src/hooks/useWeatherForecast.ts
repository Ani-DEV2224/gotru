import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { useMutation } from "@tanstack/react-query";

import { getWeatherHeatmap } from "../services/weather";
import type { HeatmapRequest } from "../types/weather";

export function useWeatherForecast() {
  const [hour, setHour] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(true);

  const mutation = useMutation({
    mutationFn: (request: HeatmapRequest) =>
      getWeatherHeatmap(request),

    retry: false,

    onSuccess: () => {
      setHour(0);
      setPlaying(false);
      setVisible(true);
    },
  });

  const { mutate } = mutation;

  const forecast = mutation.data;
  const maxHour = forecast?.forecast_hours ?? 48;
  const frame = forecast?.frames[hour];

  useEffect(() => {
    if (!playing || !forecast) {
      return;
    }

    const timer = window.setInterval(() => {
      setHour((current) =>
        current >= maxHour ? 0 : current + 1,
      );
    }, 650);

    return () => window.clearInterval(timer);
  }, [playing, forecast, maxHour]);

  const loadForecast = useCallback(
    (request: HeatmapRequest) => {
      setPlaying(false);
      mutate(request);
    },
    [mutate],
  );

  function changeHour(value: number) {
    setHour(
      Math.min(
        maxHour,
        Math.max(0, Math.round(value)),
      ),
    );
  }

  return {
    forecast,
    frame,
    hour,
    maxHour,
    playing,
    visible,
    loading: mutation.isPending,
    error: mutation.error?.message ?? null,
    loadForecast,
    setPlaying,
    setVisible,
    changeHour,
  };
}
