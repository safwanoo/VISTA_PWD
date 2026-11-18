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
Copy-Item .env.example .env
# Edit .env and set ROBOFLOW_API_KEY to a rotated Roboflow key.
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The Roboflow WebRTC initialization endpoint is `POST /api/roboflow/init-webrtc`.
The Vite development server proxies it to FastAPI, so the browser does not call
Roboflow's serverless endpoint directly. The backend only permits the workspace
and mode-specific workflows configured in `backend/.env`. Configure
`ROBOFLOW_COMPLIANCE_WORKFLOW_ID` and `ROBOFLOW_HAZARD_WORKFLOW_ID`; the legacy
`ROBOFLOW_WORKFLOW_ID` is accepted as the compliance workflow if the new
compliance variable is unset. Do not deploy this endpoint publicly until
application authentication and request rate limits are in place.

### PPE checklist rules

The backend checklist evaluator consumes Roboflow `person_ppe` entries. The
current default requires a hardhat and safety vest. For now, safety boots are
assumed worn, including when they are out of view. A detected arc-flash suit
(AFS) automatically makes the hardhat and vest not required. A harness is
recorded but is not part of compliance.
Missing required PPE makes a person non-compliant, while unclear or unobserved
required PPE leaves that person pending review. An unclear PPE finding is
treated as worn when its associated detection confidence is at least 75%.
The person-based percentage is only calculated when all observed people have
a resolved status.

The backend evaluator handles one set of person observations at a time. The
live camera's provisional compliance indicator accumulates observations by
Roboflow temporary person ID for the current camera session; those IDs may
change after occlusion or a person leaving and returning. This indicator is
not a saved or reviewed site report, and duplicate person entries still need
review before finalizing results. Ending a compliance session opens a local
report review with per-person PPE states and duplicate removal; the report is
not persisted and is lost when leaving the review. Live mode displays the
device camera preview with detection boxes drawn from the latest Roboflow data
response, rather than displaying a second processed video stream. Image mode
sends the full selected/captured image for inference and annotates every
detection returned by the workflow.

Linux or Mac environment 
```
cd /workspaces/VISTA_PWD/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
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
├── index.css             # Tailwind imports and Hallmark stamp
├── tokens.css            # Vantage theme tokens
├── base.css              # Global and responsive styles
└── main.tsx              # React entry point
```

`app/App.tsx` selects the public landing page or a workspace view from the browser URL and coordinates API status. The public site is at `/`; the installed PWA opens at `/app/` and redirects to `/app/assessments`. Workspace URLs are `/app/assessments`, `/app/reports`, and `/app/settings`. The workspace shell only contains workspace navigation, keeping the public landing page outside the PWA's `/app/` scope. `components/layout/AppShell.tsx` provides the responsive frame for workspace views. Each view lives in `pages/`; reusable presentational pieces live in `components/ui/`. Roboflow and HIRADC RAG credentials and service URLs belong on the backend, not in browser code.

The PWA manifest in `frontend/vite.config.ts` sets the standalone display mode, `/app/` scope, and app start URL. Install icons include 192px and 512px PNG files. The Vite development and preview servers provide SPA fallback for direct workspace URLs. Configure the production host to rewrite `/app/*` requests to `index.html` so direct visits and refreshes work after deployment. The service worker caches the app shell and static assets; this does not add offline assessment data storage or API syncing.

## Near-term milestones

1. Build the mobile-friendly image assessment flow.
2. Connect image capture/upload to the existing hazard detection service through FastAPI.
3. Connect detection output to the HIRADC RAG and present an editable draft.
4. Evaluate live assessment as a separate technical experiment.

## License

This project is proprietary. All rights are reserved by the copyright holder.
No permission is granted to use, copy, modify, or distribute this software
without prior written permission. See [LICENSE](LICENSE).
