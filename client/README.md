# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Authentication (JWT)

1. Start the Express API (`npm run dev` inside `server/`) and confirm MongoDB connects.
2. Start the React app (`npm run dev` inside `client/`).
3. Create an account or sign in. Public registration creates a `Viewer` account by design.
4. The client stores the bearer token in `sessionStorage` and attaches it to Express API requests. Logging out clears the token.
5. Viewers can browse episodes and analytics. The Predictions navigation item is hidden for Viewers; Analyst/Admin permissions are enforced by the Express API, not just the UI.

For this MVP, `sessionStorage` is used for convenience. A production deployment should consider an HttpOnly, Secure, SameSite cookie-based session and appropriate CSRF protections.


## Prediction API security

The React app sends prediction requests to `POST /api/predictions` on the Express API. Express verifies the JWT and permits only `Analyst` and `Admin` roles before forwarding the request to FastAPI. Set `ML_API_URL` in `server/.env` (default `http://127.0.0.1:8000`). Do not call the FastAPI `/predict` endpoint directly from the browser.
