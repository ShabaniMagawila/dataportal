# Geodata Portal Frontend

A premium React-based dashboard for browsing, previewing, and managing geodatasets stored in PostGIS.

## Features
- **Interactive Map**: Uses Leaflet and OpenStreetMap (Dark Matter) for smooth geodata visualization.
- **Dynamic Dataset Browser**: Automatically lists all available datasets from the backend.
- **Glassmorphism Sidebars**: Modern, aesthetic UI with slide-in animations.
- **Admin Management**: Integrated panel for JWT-based authentication and geodata file uploads.
- **Public Exports**: One-click GeoJSON downloads for any dataset.

## Tech Stack
- **Framework**: React (Vite)
- **Styling**: Vanilla CSS (Custom Design System)
- **Icons**: Lucide React
- **Animations**: Framer Motion
- **Maps**: React Leaflet / Leaflet

## Getting Started

### Prerequisites
- Node.js (v18+)
- Backend running on `http://localhost:8000`

### Running Locally
1. Navigate to `portal_frontend`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run dev server:
   ```bash
   npm run dev
   ```
4. Access at `http://localhost:5173`.

## Environment Notes
- The app uses a proxy (`vite.config.js`) to route `/api` requests to the backend container.
