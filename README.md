# MonCabinet

A local-first desktop application for medical practice management built with Electron, React, TypeScript, and SQLite.

## Features

- **Role-Based Workspaces**: Separate views and permissions for Doctors and Secretaries.
- **Waiting Room Queue**: Real-time patient queue management with priority handling and consultation status tracking.
- **Patient Records**: Full patient directory with medical history, allergies, chronic conditions, doctor flags, and file attachments (PDF, PNG, SVG).
- **Custom Fields**: Define global custom fields for all patients or patient-specific fields with auto-save.
- **Consultations & Prescriptions**: Record clinical notes, diagnoses, fees, and prescriptions per visit.
- **Appointments**: Schedule and track upcoming and past patient appointments.
- **Billing & Invoices**: Track consultation fees, partial/full payments, patient balances, batch settlements, and generate printable PDF invoices and patient cards.
- **LAN Multi-Machine Sync & Chat**: Built-in Express + Socket.IO LAN server allowing a secondary workstation (e.g., secretary PC) to connect to the host database in real time, plus integrated Doctor-Secretary chat.
- **Multilingual Support**: Full English, French, and Arabic (with automatic RTL layout) localization.

## Tech Stack

- **Desktop**: Electron, Node.js
- **Frontend**: React 19, TypeScript, Vite, React Router
- **Database**: SQLite (`better-sqlite3`) with Drizzle ORM
- **Networking**: Express, Socket.IO (LAN sync & real-time messaging)
- **PDF Export**: Electron `printToPDF`
- **Security**: AES-256-GCM encryption utilities, hardware fingerprinting, and clock rollback detection

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

## Project Structure

```text
├── electron/
│   ├── ipc/          # Electron IPC handlers
│   ├── lib/          # SQLite connection and Drizzle schema
│   ├── pdf/          # PDF generation and printing
│   ├── security/     # Encryption, hardware fingerprint, clock validation
│   ├── lanServer.ts  # Local network HTTP/WebSocket server
│   ├── main.ts       # Electron main process entry point
│   ├── preload.ts    # Preload bridge
│   ├── queue.ts      # Waiting room queue manager
│   └── sync.ts       # Background sync daemon
├── drizzle/          # SQLite migrations
└── src/
    ├── components/   # React UI views and modals
    ├── i18n/         # Localization context and EN/FR/AR dictionaries
    └── services/     # Frontend IPC / LAN network client
```

## License

MIT
