import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { analyzeTrip } from "../services/routes";
import { saveJourney } from "../services/journeys";

import type { JourneyInput } from "../services/journeys";
import type { TripRequest } from "../types/routes";

interface AnalysisSubmission {
  request: TripRequest;
  journey: JourneyInput;
}

export function useTripAnalysis() {
  const queryClient = useQueryClient();

  const savedJourney = useMutation({
    mutationFn: saveJourney,

    retry: false,

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["journey-vault"],
      });
    },
  });

  const mutation = useMutation({
    mutationFn: ({ request }: AnalysisSubmission) =>
      analyzeTrip(request),

    retry: false,

    onSuccess: (_analysis, { journey, request }) => {
      savedJourney.mutate({ ...journey, destination_latitude: request.destination.latitude, destination_longitude: request.destination.longitude });
    },
  });

  return {
    analysis: mutation.data ?? null,

    loading: mutation.isPending,

    error: mutation.error?.message ?? null,

    saveStatus: savedJourney.status,

    saveError: savedJourney.error?.message ?? null,

    savedJourneyId: savedJourney.data?.id ?? null,

    submitTrip: (
      request: TripRequest,
      journey: JourneyInput,
    ) => {
      mutation.mutate({ request, journey });
    },

    reset: () => {
      mutation.reset();
      savedJourney.reset();
    },
  };
}
