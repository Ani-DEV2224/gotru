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
- Expandable mobile map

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

The previous verified baseline consists of 191 backend
tests and 23 frontend tests.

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

## Deployment

The repository includes deployment configurations
for Render and Vercel.

Live geocoding, truck routing, checkpoint generation and weather-aware journey analysis have been verified locally.

Public deployment is pending.

## Limitations

- Live truck routing requires valid TomTom credentials.
- Alternative route availability depends on the provider.
- Weather forecasts are estimates and may change.
- Weather risk is evaluated at sampled checkpoints.
- Local-memory caching and throttling are intended
  for assessment-scale usage.
- GOtru is a decision-support application, not a
  guarantee of road safety.

## Developer

Aniedi John Denis

Full-Stack Developer and Data Scientist

Developed for the Spotter Labs technical assessment.
