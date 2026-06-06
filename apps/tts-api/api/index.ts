// Vercel serverless entrypoint.
// app.ts handles env file loading at module import time (dotenv calls will
// silently no-op on Vercel since no .env.* files exist there — env vars are
// injected directly by Vercel from the dashboard).
import app from '../src/app.js';

export default app;
