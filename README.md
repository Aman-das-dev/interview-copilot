# interview-copilot

An always-on-top Electron + React + Vite desktop overlay for real-time interview assistance, featuring Voice Activity Detection (VAD) audio capture and screen code scanning.

## Features

- **Always-on-top Desktop Overlay**: Draggable `450×700` Electron window (`main.js`) with a dark translucent UI and custom `interview-copilot://` protocol registration.
- **VAD Audio Capture**: Monitors microphone input levels via the Web Audio API and sends recorded speech segments after 1.5s of silence to `POST http://localhost:5000/api/copilot/audio`.
- **Code Scan**: Captures coding problems via `POST http://localhost:5000/api/copilot/vision` and displays the detected solution and explanation.
- **Desktop Capture Bridge**: Exposes `window.electronAPI.getDesktopSources(types)` via `preload.js` backed by Electron's `desktopCapturer` (`GET_SOURCES` IPC handler).

## Prerequisites

- Node.js & npm
- A local copilot backend running on `http://localhost:5000` exposing `/api/copilot/audio` and `/api/copilot/vision`

## Getting Started

Install dependencies:

```bash
npm install
```

Run the Vite dev server (port `5175`) together with Electron:

```bash
npm run dev
```

## Available Scripts

- `npm run dev` — Starts Vite and launches the Electron window once `localhost:5175` is ready.
- `npm run electron:start` — Launches Electron directly in development mode.
- `npm run build` — Builds the React frontend into `dist/`.
- `npm run preview` — Previews the production Vite build.
- `npm run lint` — Runs ESLint across the repository.

## Project Structure

```text
├── main.js            # Electron main process, window creation, and IPC handlers
├── preload.js         # Context bridge exposing window.electronAPI
├── index.html         # Renderer HTML entry point
├── vite.config.mjs    # Vite configuration (dev server on port 5175)
├── eslint.config.js   # ESLint flat configuration
├── public/            # Static SVG assets
└── src/
    ├── App.jsx        # Overlay UI, VAD audio loop, and vision scan controls
    ├── App.css        # Component styles
    ├── index.css      # Base/global styles
    └── main.jsx       # React entry point
```
