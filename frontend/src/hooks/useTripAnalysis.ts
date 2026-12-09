import { useMutation } from "@tanstack/react-query";
import { analyzeTrip } from "../services/routes";
import type { TripRequest } from "../types/routes";

export function useTripAnalysis() {
  const mutation = useMutation({ mutationFn: (request: TripRequest) => analyzeTrip(request), retry: false });
  return {
    analysis: mutation.data ?? null,
    loading: mutation.isPending,
    error: mutation.error?.message ?? null,
    submitTrip: (request: TripRequest) => mutation.mutate(request),
    reset: mutation.reset,
  };
}
