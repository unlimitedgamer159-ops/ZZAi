<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/09809747-e589-4457-b8b8-553ec5fa9e2c

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in `.env.local` to your Gemini API key.
3. Run the app:
   `npm run dev`

## Deploy on Vercel

This repository is now configured for Vercel with `vercel.json`.

1. Import this repository into Vercel.
2. In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` (required)
3. Deploy.

Vercel will run `npm install`, then `npm run build`, and serve the `dist` directory.
SPA routes are rewritten to `index.html` so client-side routing works correctly.
