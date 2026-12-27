# Krikbuzz Live

Real-time cricket match centre.

Live: https://krikbuzz-live-3lqh.onrender.com/

## Stack
React, Vite, Tailwind, shadcn/ui, Node, Express, ws, MongoDB, Groq

## Run locally
1. Create server/.env with PORT, MONGO_URL, JWT_SECRET, GROQ_API_KEY, GROQ_MODEL, ADMIN_EMAIL, ADMIN_PASSWORD, RUN_SIMULATOR=true
2. In server: npm install, then npm run dev
3. In client: npm install, then npm run dev

## Assumptions
- Overs are numbered from 1.
- Predictions: 10 points for the right bucket, 3 for a neighbouring one.
