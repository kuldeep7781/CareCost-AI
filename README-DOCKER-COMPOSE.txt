CARE COST INSIGHTS — FULL DOCKER STACK

This bundle assembles the uploaded React client, Express backend, trained ML model,
and metadata into one Docker Compose project. It adds local MongoDB with a persistent
volume and private service-to-service networking.

SERVICES
- frontend: React/Vite production build served by Nginx at http://localhost:8080
- backend: Express API, JWT/RBAC, MongoDB access, AI provider integration
- ml-api: FastAPI model inference, model metadata, prediction audit log
- mongo: MongoDB 8 with persistent Docker volume

FIRST-TIME SETUP (PowerShell)
1. Extract this ZIP to a new folder, e.g. Desktop/carecost-insights-dockerized.
2. Confirm Docker Desktop says Engine running.
3. Open PowerShell in the extracted project root.
4. Create your local environment file:
     Copy-Item .env.docker.example .env
5. Edit .env and set JWT_SECRET to a long random value (32+ characters).
   Optionally add your Gemini/Groq/OpenRouter keys. Do not paste secrets into chat.
6. Build and start the entire stack:
     docker compose up --build -d
7. Check service status:
     docker compose ps
8. Open:
     http://localhost:8080

USE THE APP
- Register/login through the React app. Public registration creates Viewer by design.
- Use an Admin/Analyst account to access prediction and write operations according
  to the role permissions in the uploaded backend.
- Prediction flow: React -> Nginx /api proxy -> Express -> FastAPI ML service.
- Episode persistence: React -> Express -> MongoDB.
- AI assistant: Express calls whichever configured AI provider is available.

IMPORTANT MODEL COMPATIBILITY
The supplied model metadata says it was trained with Python 3.14.5 and
scikit-learn 1.10.0. The ML image therefore uses Python 3.14 and pins
scikit-learn 1.10.0. If the image build cannot find compatible wheels or the
model fails to load, do not silently change the sklearn version: rebuild the
model inside the same pinned Python image, or adjust the image to the exact
training environment and retrain/re-export the artifact.

MONGODB
The default stack uses a local MongoDB container and persists data in volume
mongo_data. This is independent of any MongoDB Atlas URI previously used locally.
To use Atlas instead, edit MONGODB_URI in the root .env to your Atlas connection
string; do not expose that string in screenshots or chat.

USEFUL COMMANDS
  docker compose up --build -d
  docker compose ps
  docker compose logs -f frontend
  docker compose logs -f backend
  docker compose logs -f ml-api
  docker compose logs -f mongo
  docker compose down
  docker compose down -v

WARNING: `docker compose down -v` deletes the MongoDB and prediction-log volumes.
Use it only when you intentionally want to delete persisted container data.

TROUBLESHOOTING
- Docker Desktop / WSL not running: wait until Engine running before Compose commands.
- Frontend loads but API fails: inspect `docker compose logs backend`; ensure backend
  is healthy and Nginx proxy is serving /api.
- Backend cannot connect to MongoDB: inspect mongo health and MONGODB_URI. Inside
  Compose, the Mongo host is `mongo`, not localhost.
- Backend prediction fails: inspect ml-api logs and check its health endpoint.
- ML artifact load error: check the Python/scikit-learn compatibility note above.
- Port 8080 busy: change frontend ports mapping from 8080:80 to 8081:80 and open
  http://localhost:8081.

SCOPE / SAFETY
- The Streamlit app.py from the uploaded archive is not part of this React stack.
- The Docker stack uses synthetic healthcare data only; it is not suitable for real
  clinical decisions or actual hospital billing.
- API keys and JWT secrets are passed at runtime, not baked into images.
- This is a local development deployment baseline, not a hardened public production
  deployment. Before public hosting, add TLS, secure cookie strategy, secret manager,
  backups, monitoring, rate-limit review and access-control tests.
