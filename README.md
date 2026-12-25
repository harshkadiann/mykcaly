# SILYCALY — Personal Calorie Intelligence

A scientifically grounded, full-stack personal calorie, metabolism, macronutrient, weight, and food tracking web application.

## Features

1. **Welcome Page** — Overview of the metabolic model and science pillars.
2. **Profile Setup & Editing (Onboarding)** — Age, biological sex, height, current/target weight, non-exercise activity level, weekly exercise burn, and metric/imperial unit support with live calculation preview.
3. **Main Dashboard** — Current Weight, Height, BMI, BMR, TDEE, Weekly Exercise Burn, Recommended Daily Calories, Daily Protein/Carbs/Fat targets, Energy Split bar, Goal Comparison chart, Macro Donut chart, today's calorie ring, and Weight Trend preview.
4. **Calorie Intelligence Engine** — Fat Loss (15–20% moderate deficit), Maintenance (TDEE), and Muscle Gain (5–10% lean surplus) cards with adjustable sliders, projected weekly rates & target timelines, transparent formula breakdown, and safety warnings.
5. **Macronutrient Calculator** — Weight-based protein (`g/kg`) and percentage ratio modes guaranteed to reconcile against the selected calorie target, plus daily fiber guidance and 4-meal distribution.
6. **Weight Tracker** — Log daily/weekly weigh-ins, view history table, moving average trend line, target weight reference line, weekly velocity, and goal completion percentage.
7. **Daily Food Log** — Optional food tracker with date picker, meal categories, quick food presets, auto-calorie macro helper, remaining calories & protein rings, and macro progress bars.
8. **Settings & Data** — Metric/Imperial toggle, JSON backup export, sample tracking data loader, full reset, and scientific methodology notes.

## Scientific Methodology

- **BMR (Mifflin-St Jeor, 1990)**
  - Male: `(10 × weight_kg) + (6.25 × height_cm) − (5 × age) + 5`
  - Female: `(10 × weight_kg) + (6.25 × height_cm) − (5 × age) − 161`
- **TDEE (Avoiding Double-Counting)**
  - `TDEE = (BMR × Non-Exercise Activity Multiplier) + (Weekly Exercise Calories ÷ 7)`
  - Multipliers: Sedentary `1.2`, Lightly Active `1.375`, Moderately Active `1.55`, Very Active `1.725`, Extremely Active `1.9`
- **Safety Checks**
  - Dynamic warnings when targets fall below BMR, below general safety floors (`1,200 kcal` female / `1,500 kcal` male), when deficit exceeds 20%, when surplus exceeds 10%, when BMI is underweight during weight loss, or when exercise burn may be double-counted.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, Vite
- **Backend:** FastAPI, Pydantic v2, PostgreSQL (production via `DATABASE_URL`) / SQLite (local development, WAL mode)
- **Tests:** Pytest (unit + end-to-end API integration tests)

## Running Locally

### Quick Start (both servers)

```bash
chmod +x start.sh
./start.sh
```

Then open **http://localhost:5173** in your browser.

### Manual Start

**Backend:**
```bash
cd backend
./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend:**
```bash
cd frontend
npm run dev
```

### Production Build (single server)

```bash
cd frontend && npm run build
cd ../backend && ./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

FastAPI automatically serves `frontend/dist` at **http://127.0.0.1:8000** when built!

### Running Backend Tests

```bash
PYTHONPATH=backend backend/.venv/bin/pytest -v backend/tests
```
