# CareCost Insights — Express API

## Included
- Existing episode CRUD and analytics API
- MongoDB connection
- User registration and login
- bcrypt password hashing
- JWT authentication middleware
- Role authorization middleware (available for route protection)
- Auth endpoint rate limiting

## Setup
1. Extract this folder as `carecost-insights/server`.
2. Copy `.env.example` to `.env`.
3. Set your MongoDB URI and a random JWT secret (at least 32 characters).
4. From this folder run:

```bash
npm install
npm run dev
```

## Authentication endpoints

### Register
`POST /api/auth/register`

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "TestPassword123"
}
```

Public registration always creates a `Viewer` role. A submitted `role` field is ignored.

### Login
`POST /api/auth/login`

```json
{
  "email": "test@example.com",
  "password": "TestPassword123"
}
```

### Current user
`GET /api/auth/me`

Header:
`Authorization: Bearer YOUR_TOKEN`

## Important
The `protect` and `authorize` middleware are implemented but episode routes are not yet protected in this version. Existing episode endpoints remain accessible as before. Apply role restrictions in the next implementation step.

Do not commit `.env`. Do not place real secrets in `.env.example`.


## Role-protected prediction endpoint

`POST /api/predictions` requires a Bearer JWT and permits only `Analyst` or `Admin`. Express forwards validated request data to FastAPI at `ML_API_URL` (default `http://127.0.0.1:8000`). FastAPI remains a private internal service; the React app must not call it directly.

Episode permissions: all authenticated roles can read; Analyst/Admin can create and update; only Admin can delete.
