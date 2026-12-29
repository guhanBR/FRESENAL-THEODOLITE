# Fresenal Theodolite

Phase 1 initialized project workspace for **Fresenal Theodolite**, built with:

- **Frontend:** HTML5, CSS3, JavaScript (ES6 Modules), HTML5 Canvas API
- **Backend:** Node.js, Express.js
- **Database:** MySQL (`mysql2` connection pool)

## Project Structure

```text
FRESENAL THEODOLITE/
├── backend/
│   ├── config/          # Environment and MySQL pool configuration
│   ├── controllers/     # Route request handlers
│   ├── middleware/      # Logger, 404, and error handling middleware
│   ├── routes/          # Express API route definitions
│   ├── sql/             # MySQL schema initialization script
│   └── server.js        # Express application entry point
├── frontend/
│   ├── assets/
│   │   ├── fonts/
│   │   ├── icons/
│   │   └── images/
│   ├── css/             # Reset, design tokens, and application styles
│   ├── js/
│   │   ├── canvas/      # Canvas API theodolite viewport renderer
│   │   ├── services/    # Backend API client
│   │   ├── utils/       # Angle conversion and formatting helpers
│   │   └── main.js      # Frontend ES6 entry point
│   └── index.html       # HTML5 entry page
├── .env.example         # Environment template
├── .gitignore
├── package.json
└── README.md
```

## Setup & Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (copied from `.env.example`).
3. (Optional for Phase 1) Initialize the MySQL schema:
   ```sql
   source backend/sql/schema.sql;
   ```
4. Start the server:
   - Production: `npm start`
   - Development (auto-reload): `npm run dev`
5. Open `http://localhost:3000` in your browser.

## API Endpoints

- `GET /api/health` — Returns server status and live MySQL connection status.
- `GET /api/observations` — Lists saved theodolite observations from MySQL.
- `POST /api/observations` — Saves a new theodolite observation.
