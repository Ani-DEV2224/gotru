# GOtru

### Smarter routes. Safer journeys.

GOtru is a weather-aware truck route planning application
developed for the Spotter Labs Full-Stack Developer
technical assessment.

## Overview

GOtru helps truck drivers evaluate alternative routes
using forecast weather conditions, cargo weight,
estimated arrival times and journey duration.

## Core Features

- Location autocomplete and geocoding
- Up to three alternative truck routes
- Configurable 10, 25 or 50-mile weather checkpoints
- Weather forecasts evaluated at checkpoint ETAs
- Wind, rain and snow risk classification
- Cargo-weight-dependent wind risk assessment
- Route comparison and recommendation engine
- Interactive geographic map
- Weather risk visualization
- 48-hour forecast timeline
- Responsive desktop and mobile dashboard
- Full-screen map on desktop and mobile
- Global location search and map coverage (routing depends on provider coverage)
- Automatic journey history after successful analysis
- Dedicated desktop and mobile History navigation
- Revocable, read-only sharing of current and previous journey plans

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- MapLibre GL JS
- TanStack Query
- Lucide React
- Motion
- Vitest

### Backend

- Python
- Django
- Django REST Framework
- HTTPX
- Pytest
- Ruff
- Gunicorn
- WhiteNoise

### External Services

- TomTom: geocoding and truck route calculation
- Open-Meteo: weather forecasts
- OpenFreeMap: geographic map data

## Architecture

The React frontend communicates with the Django REST API.

Django handles provider integrations, checkpoint
generation, weather normalization, risk assessment
and route recommendations.

Provider credentials are stored exclusively on the backend.

The frontend renders the resulting geographic geometry,
risk classifications, route summaries and forecast frames.

## Local Installation

Requirements:

- Node.js 24
- Python 3.14
- Git
- TomTom API credentials for live route planning

### Backend

    cd backend
    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    Copy-Item .env.example .env

Configure DJANGO_SECRET_KEY and TOMTOM_API_KEY in .env.

    python manage.py migrate
    python manage.py runserver

### Frontend

    cd frontend
    npm ci
    Copy-Item .env.example .env
    npm run dev

Set VITE_API_BASE_URL to:

    http://127.0.0.1:8000/api/v1

Open http://localhost:5173.

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/v1/health/ | API health |
| GET | /api/v1/locations/search/ | Location search |
| POST | /api/v1/routes/analyze/ | Route analysis |
| POST | /api/v1/weather/heatmap/ | Forecast visualization |
| GET, POST | /api/v1/journeys/ | Private journey history and creation |
| DELETE | /api/v1/journeys/{id}/ | Delete an owned journey |
| POST, DELETE | /api/v1/journeys/{id}/share/ | Create or revoke a share link |
| GET | /api/v1/shared-journey/ | Read-only shared journey |

## Risk Assessment

Weather conditions are classified into five risk levels:

1. Low
2. Moderate
3. High
4. Severe
5. No Travel

Cargo-weight-dependent wind rules are applied alongside
the weather thresholds.

Route recommendations prioritize:

1. Fewer severe-risk miles
2. Fewer high-risk miles
3. Lower average risk
4. Shorter estimated travel duration

Routes containing No Travel conditions or incomplete
weather assessments are excluded from safe recommendations.

See docs/risk-methodology.md for implementation details.

## Testing

Backend:

    cd backend
    python -m pytest
    python -m ruff check .

Frontend:

    cd frontend
    npm run verify

The recorded local regression baseline for Journey Vault is 248 backend tests
(including 20 Journey Vault tests) and 37 frontend tests (285 total).
Lint, type checking and the production frontend build also passed locally.
The frontend suite includes the full-screen map regression test; automatic
saving and the complete sharing workflow still require browser acceptance testing.

[Continuous integration](https://github.com/Ani-DEV2224/gotru/actions)

GitHub Actions is configured to verify both applications.

## Performance

Image optimization reduced the original GOtru logo size
by approximately 91 percent and the wordmark by 95 percent.

JavaScript code splitting reduced the initial application
bundle by approximately 73 percent, with the mapping
engine loaded separately.

## Security

- Environment-based credential management
- Restricted CORS configuration
- Request validation
- Endpoint-specific API throttling
- Provider timeout and error handling
- No API credentials committed to version control
- Random browser-local owner credential and separate share credential, stored as hashes on the backend
- Seven-day read-only sharing links; regeneration, revocation and deletion invalidate access

## Deployment

The repository includes deployment configurations
for Render and Vercel.

Live geocoding, truck routing, checkpoint generation and weather-aware journey analysis have been verified locally.

| Component | Deployment |
|-----------|------------|
| Frontend | [GOtru on Vercel](https://gotru.vercel.app) |
| Backend | [Render health endpoint](https://gotru-backend.onrender.com/api/v1/health/) |
| Database | Neon PostgreSQL (production); SQLite (default local development) |

The hosting platforms report successful deployments. Public network
accessibility and the full hosted journey analysis still require verification.
The local setup above is available as a reproducible fallback.

Production uses `GOTRU_USE_NEON=True` and a private `DATABASE_URL_UNPOOLED`
on Render. Set `VITE_API_BASE_URL=/api/v1` on Vercel; the explicit rewrites in
`frontend/vercel.json` proxy API requests to Render. Restrict Django allowed
hosts and CORS to the actual deployed hosts.
Never expose database credentials or provider API keys in frontend variables.

## Limitations

- Journey history retains submitted plan details, not live GPS positions,
  route geometry or historical weather snapshots. Persistent provider-derived
  route and weather data require separate licensing review.
- History ownership is browser-local, not account-based; clearing site storage
  can remove access. Each owner can retain up to 100 plans.
- Automatic saving attempts persistence after analysis. A failed save is
  reported; automatic retry and server-side idempotency are not implemented.
- Anyone possessing a valid sharing link can read the saved plan until expiry
  or revocation. SMS and WhatsApp open the user's messaging app rather than
  sending messages automatically. External sharing requires a reachable public URL.
- Live truck routing requires valid TomTom credentials.
- Alternative route availability depends on the provider.
- Weather forecasts are estimates and may change.
- Weather risk is evaluated at sampled checkpoints.
- The heatmap is a sampled, smoothed corridor visualization, not a continuous weather field. Point markers show the actual classified forecast values.
- Forecast requests are bounded and cached; monthly outbound routing and geocoding request budgets are tracked in the database. The legacy `HERE_*_MONTHLY_LIMIT` setting names currently govern TomTom usage.
- Local-memory caching and throttling are intended
  for assessment-scale usage.
- GOtru is a decision-support application, not a
  guarantee of road safety.

## Reviewer walkthrough

1. Enter Chicago, Illinois and Detroit, Michigan, a departure time within
   the forecast horizon, and a 35,000 lb load.
2. Choose the 25-mile checkpoint interval and analyze the journey.
3. Compare all available alternative routes, exposure mileage, average
   risk, ETA and the recommended route's explanation.
4. Select a route and inspect checkpoints on the geographic map.
5. Move the weather timeline from +0h to +48h, and toggle its playback
   and visibility. Expand the map on desktop or mobile to inspect the same controls.
6. After successful analysis, confirm automatic saving; open History from the
   desktop sidebar or mobile bottom bar. Return to Plan and check that analysis remains available.
7. Select Share current journey, generate a read-only link, and open it in a
   separate browser session. Confirm that the recipient cannot edit or delete
   the plan. Revoke the link in History and verify that it is unavailable.
8. Review the [risk methodology](docs/risk-methodology.md) and the dedicated
   [recommendation tests](backend/route_planner/tests/test_recommendation.py).

Live results depend on current forecasts and provider availability. The
example is a reproducible input, not a promise of three routes or a
particular risk level. If weather data is missing or No Travel conditions
are present, GOtru does not recommend the affected route.

## Developer

Aniedi John Denis

Full-Stack Developer and Data Scientist

Developed for the Spotter Labs technical assessment.
