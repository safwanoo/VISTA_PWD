# VISTA PWD

**VISTA** — **Visual Intelligence for Safety, Threats & Assessments** — is a progressive web app (PWA) concept for supporting field safety assessments and HIRADC preparation.

This repository contains the development scaffold for VISTA's progressive web app. The PWA delivery direction is confirmed to keep the first version practical within the available time.

## Project overview

VISTA is intended to help a user assess a worksite by combining visual hazard detection with the project's existing HIRADC Retrieval-Augmented Generation (RAG) capability.

The initial concept has two modes:

1. **Image assessment** — capture or select a site image, detect visible hazards, and use the results to assist with a HIRADC assessment.
2. **Live assessment** — use the device camera to inspect a work area over time and update the assessment as hazards are detected. This mode is exploratory and its inference architecture has not been finalized.

VISTA is intended to support a competent person's assessment, not replace professional review or site-specific safety procedures.

## Technology stack

- **PWA frontend:** React + TypeScript, built with Vite and styled with Tailwind CSS.
- **Backend:** Python + FastAPI.
- **Object detection:** existing Roboflow model.
- **Hazard reasoning:** existing HIRADC RAG.
- **Live video:** exploratory; test latency, connectivity, and inference cost before treating it as a core requirement.

## Intended high-level flow

```text
Phone browser / installed PWA
            ↓
React + TypeScript frontend (Vite + Tailwind CSS)
            ↓
         FastAPI backend
            ├── Roboflow object detection
            └── Existing HIRADC RAG
            ↓
      Reviewable HIRADC draft
```

The browser app, detection service, and HIRADC RAG should communicate through explicit API contracts. Credentials for private services must be handled by a trusted backend rather than embedded in public frontend code.

## Development setup

Prerequisites: Node.js/npm, Python 3.12 or newer, and Git. The commands below are for Windows PowerShell.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173`. Its development server proxies `/api` requests to FastAPI at `http://127.0.0.1:8000`.

### Backend

Open a second PowerShell terminal from the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API docs are available at `http://127.0.0.1:8000/docs`; the health check is `http://127.0.0.1:8000/api/health`.

### Frontend structure

```text
frontend/src/
├── app/                 # App-level state and view selection
├── components/
│   ├── layout/           # Shared application shell and navigation
│   └── ui/               # Reusable UI elements such as icons and page headers
├── pages/                # Landing page and workspace placeholders
├── services/             # Frontend API calls as integrations are added
├── types/                # Shared TypeScript types
├── index.css             # Tailwind import and global styles
└── main.tsx              # React entry point
```

`app/App.tsx` starts on the public landing page and coordinates the current view and API status. The dashboard is intentionally deferred. `components/layout/AppShell.tsx` provides the responsive frame for workspace views. Each view lives in `pages/`; reusable presentational pieces live in `components/ui/`. Roboflow and HIRADC RAG credentials and service URLs belong on the backend, not in browser code.

## Near-term milestones

1. Build the mobile-friendly image assessment flow.
2. Connect image capture/upload to the existing hazard detection service through FastAPI.
3. Connect detection output to the HIRADC RAG and present an editable draft.
4. Evaluate live assessment as a separate technical experiment.

## License

This project is proprietary. All rights are reserved by the copyright holder.
No permission is granted to use, copy, modify, or distribute this software
without prior written permission. See [LICENSE](LICENSE).
