# Transit Pulse

Transit Pulse is a full-stack Bengaluru transit tracker built with React, FastAPI, MySQL, Socket.IO, and TensorFlow. It provides live bus tracking, route occupancy insights, and a Bus Guru assistant for route questions.

## GitHub Description

Full-stack Bengaluru transit tracker with live bus routes, occupancy updates, and an AI-powered Bus Guru assistant.

## Complete Folder Structure

```text
Transit Pulse/
  backend/
    app/
      auth/
      db/
      ml/
      models/
      routes/
      schemas/
      services/
      config.py
      main.py
    sql/
      schema.sql
      seed.sql
    requirements.txt
    .env.example
  frontend/
    src/
      components/
      context/
      pages/
      services/
      styles/
      App.jsx
      main.jsx
    index.html
    package.json
    vite.config.js
    .env.example
  README.md
```

## Backend (FastAPI)

### Features Implemented
- JWT authentication with register/login and bcrypt hashing
- Protected APIs for live tracking, crowd data, and bus info
- Socket.IO integration for real-time bus updates
- MySQL database with SQLAlchemy models
- Google Geocoding API integration for user location address lookup
- TensorFlow + OpenCV crowd occupancy prediction API
- Bus Guru backend prompt tuning for concise, plain-text, transit-focused answers
- ETA calculation tuned for realistic values (next-stop ETA bounded to 20 minutes max)

### Main Backend Entry
- `backend/app/main.py`

Run backend:

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Database Schema (MySQL)

- SQL schema: `backend/sql/schema.sql`
- Seed data: `backend/sql/seed.sql`

Required tables included:
- Users (`users`)
- Buses (`buses`)
- Routes (`routes`)
- Stops (`stops`)
- Live_Location (`live_location`)
- Crowd_Data (`crowd_data`)

Load schema and seed:

```sql
SOURCE backend/sql/schema.sql;
SOURCE backend/sql/seed.sql;
```

## ML Module

- File: `backend/app/ml/crowd_model.py`
- Uses OpenCV for image feature extraction (edge density + brightness)
- Uses TensorFlow model to predict crowd occupancy percentage
- API endpoint: `POST /api/ml/predict-crowd`

## Frontend (React)

### Pages Implemented
- Home (`/`)
- Live Tracking (`/live-tracking`)

### UI Requirements Covered
- Top-right nav: Home, Live Tracking
- Home page with gradient purple to pink, title/subtitle, BMTC tag, CTA buttons, and stats cards
- Live tracking page with Google Map, bus status, stops, ETA, occupancy, route details, user location, and socket updates
- Home page visitor counter fixed at bottom-right (increments per homepage visit in local storage)
- Bus Guru trip responses include route path details (start to end with main stops) and direction-aware matching

Run frontend:

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

## API Integration Examples

### JavaScript Integration Example

```javascript
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:8000' });
const token = localStorage.getItem('transit_pulse_token');

api.get('/api/live-tracking/1/live', {
  headers: { Authorization: `Bearer ${token}` }
}).then(({ data }) => {
  console.log(data);
});
```

### Socket.IO Integration Example

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:8000');
socket.emit('join_bus_room', { bus_id: 1 });
socket.on('bus_update', (payload) => {
  console.log('Live bus update', payload);
});
```

## Required Environment Variables

Backend `.env`:
- `DATABASE_URL`
- `JWT_SECRET_KEY`
- `JWT_ALGORITHM`
- `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`
- `GOOGLE_MAPS_API_KEY`
- `SOCKET_IO_CORS_ORIGINS`
- `LLM_API_KEY`
- `LLM_BASE_URL`
- `LLM_MODEL`
- `LLM_TIMEOUT_SECONDS`

Frontend `.env`:
- `VITE_API_BASE_URL`
- `VITE_SOCKET_URL`
- `VITE_GOOGLE_MAPS_API_KEY`
- `VITE_OPENROUTER_API_KEY`
- `VITE_OPENROUTER_MODEL`
- `VITE_OPENROUTER_BASE_URL`

## Notes

- Live tracking updates are currently simulated every 5 seconds for prototype behavior.
- Bus Guru prefers deterministic local transit logic first for route/ETA/crowd/status questions to reduce hallucinations.
- Replace demo keys/secrets before production deployment.
- Ensure MySQL server is running and database user has create/read/write permissions.

## Safety Measures

- JWT authentication protects private API routes.
- Passwords are hashed with bcrypt before storing in the database.
- Secrets and API keys should stay in `.env` files and never be committed to GitHub.
- CORS is restricted to the frontend origins configured in the backend.
- The frontend stores the auth token locally so the user session can survive refresh, but logout clears it.
- Demo data and seeded routes are safe to keep public, but production data should be reviewed before publishing.
- Remove any real database credentials, OpenRouter keys, or Google Maps keys before pushing the project.
