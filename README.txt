CARE COST INSIGHTS — TASK 6: DOCKERIZE EXPRESS BACKEND

This package was prepared against the uploaded Express server source and package files.
It adds:
- server/Dockerfile
- server/.dockerignore

KEEP YOUR EXISTING SERVER FILES
Extract these files into your existing project so the two files land in:
  carecost-insights/server/Dockerfile
  carecost-insights/server/.dockerignore

Do not replace server/src, package.json, or package-lock.json.

BUILD
Open PowerShell in the server folder:
  cd server
  docker build -t carecost-backend .

RUN (standalone test)
The backend needs MONGODB_URI and JWT_SECRET. It also needs your ML API URL
if you want prediction forwarding. Pass secrets at runtime; never copy .env
into the image.

PowerShell example (replace placeholders with your own values locally):
  docker run --name carecost-backend-container -p 5000:5000 `
    -e MONGODB_URI="YOUR_MONGODB_CONNECTION_STRING" `
    -e JWT_SECRET="YOUR_LONG_RANDOM_SECRET" `
    -e CLIENT_URL="http://localhost:5173" `
    -e ML_API_URL="http://host.docker.internal:8000" `
    carecost-backend

If the ML API is also in Docker on the same Compose network, use
ML_API_URL=http://ml-api:8000 instead of host.docker.internal.

TEST
  http://localhost:5000/api/health

Also test login and authenticated endpoints from your existing React app or Postman.
The health endpoint confirms the Express process is responding; successful startup
also requires MongoDB connection because server.js connects before listening.

STOP / REMOVE
  docker stop carecost-backend-container
  docker rm carecost-backend-container

SECURITY
- Do not commit or copy server/.env into the image.
- Do not paste MongoDB URIs, JWT secrets, or provider API keys into chat.
- If credentials in an uploaded .env archive were real, rotate them.
- This task containerizes only Express. Docker Compose networking and the React
  container are the next task.
