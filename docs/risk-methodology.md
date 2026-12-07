# GOtru - Risk Methodology

## Source

Spotter Full Stack Developer Assessment:
Weather-Aware Truck Routing.

## Weather classification

The application implements all five assessment
risk levels: Low, Moderate, High, Severe and No Travel.

Wind is measured in mph.
Rainfall and snowfall are measured in inches per hour.
Cargo load is measured in pounds.

## Boundary conventions

The assessment contains overlapping precipitation
thresholds. GOtru assigns shared boundaries to the
higher risk classification.

Rainfall exactly 1.00 in/hr remains Severe.
Snowfall exactly 3.00 in/hr remains Severe.

Integer wind bands are treated as continuous,
lower-inclusive and upper-exclusive ranges.

Load thresholds are strictly greater than
30,000 lb and 40,000 lb, respectively.

## Combined risk

Numeric risk scores range from 1 to 5.

The final checkpoint risk is the maximum of wind,
rain, snow and load-adjusted wind risk.

## Route exposure

Route exposure is measured using segment mileage.

Average risk is distance weighted:

sum(segment miles * risk score) / total route miles

The final partial route interval uses its actual
distance rather than the full checkpoint interval.

## Route recommendation

Routes containing No Travel checkpoints are excluded
from recommendation but remain visible for comparison.

Eligible routes are ranked lexicographically by:

1. Severe miles
2. High miles
3. Average risk
4. Travel duration

Completely equal routes retain their original order.

If no travel-eligible route exists, the application
does not recommend an unsafe route.

## Limitations

These assessments are based on forecast conditions
and are not a guarantee of road or driving safety.

Missing weather information must not be treated
as Low risk.

Weather forecasts do not replace official road
closures, operational policies or driver judgment.

## Implementation assumptions

Numeric risk scores, distance weighting, combined
risk aggregation and exclusion of No Travel routes
are documented implementation decisions where the
assessment does not prescribe an exact method.

## Checkpoint generation

GOtru samples the provider's actual route geometry
at intervals of 10, 25 or 50 miles.

Origin and destination are always included.
The final partial interval retains its actual length.

Haversine distances are used to distribute provider
road mileage across adjacent route geometry vertices.

## Estimated arrival times

Checkpoint arrival times use provider span durations
when valid span information is available.

Otherwise, section duration is distributed
proportionally along the section geometry.

All arrival timestamps are normalized to UTC.

## Weather matching

Forecast conditions are matched to checkpoint ETAs.

Each checkpoint's risk classification is applied to
the following road interval. This is a sampled
approximation of weather exposure between points.

Routes with missing checkpoint forecasts are excluded
from recommendation.

Identical weather coordinates are deduplicated
before forecast requests.

Forecast-based eligibility does not establish that
a road is legally open or operationally safe.
