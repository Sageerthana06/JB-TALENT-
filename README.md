# JB TALENT

JB TALENT is split into independent frontend and backend applications.

```text
JB-TALENT/
├── frontend/
├── backend/
├── assets/
├── scripts/
├── README.md
└── .gitignore
```

## Frontend

The React/Vite application is in [frontend/](frontend/). Its standalone public site, React portal,
components, styles, and bundled UI assets are preserved.

```powershell
Set-Location E:\Talent\frontend
npm install
npm run dev
```

Vite runs at `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

To use live vacancies and the API-backed React portal instead of sample data, create
`frontend/.env.local`:

```dotenv
VITE_USE_SAMPLE_DATA=false
```

## Backend

The Express API is in [backend/](backend/). Configure private runtime settings in
`backend/.env` (see `backend/.env.example`). The backend uses the existing local JSON/database
configuration and upload directories.

```powershell
Set-Location E:\Talent\backend
npm install
npm run dev
```

The API runs at `http://localhost:5000` by default. API routes are available under `/api`.

## Run both applications

Open one PowerShell for each application:

```powershell
Set-Location E:\Talent\frontend
npm install
npm run dev
```

```powershell
Set-Location E:\Talent\backend
npm install
npm run dev
```

From the project root, the root development helper can start both:

```powershell
Set-Location E:\Talent
npm run dev
```

## Tests

```powershell
Set-Location E:\Talent\backend
npm test

Set-Location E:\Talent\frontend
npm test
```
