# Study Tests

A phone app that turns your study material into a practice test.

Take photos of your notes or textbook, or add a PDF. The app makes a
multiple-choice test whose questions come only from what that material says.
You see right away whether each answer was right, with a short explanation,
and at the end you get your score and a review of your mistakes.

```
[ Home ]  ->  [ New test ]  ->  [ Test ]  ->  [ Results ]
saved tests   photos / PDF     one question   score + review
+ best score  # of questions   at a time,     of mistakes,
              difficulty       instant ✓/✗    retake
```

Light and dark mode follow the phone's setting.

## How it's built

```
project/
├── app/      the phone app (React Native + Expo, TypeScript)
└── server/   a small server (Node.js + Express, TypeScript) that talks to the AI
```

The app sends the photos/PDFs to **our server**, and the server asks the AI
(Google Gemini) to write the questions. The AI key lives only on the server: anything
inside an app can be pulled out by whoever installs it.

- `app/src/app/` holds the screens (each file is one screen):
  - `index.tsx`: home
  - `new.tsx`: new test
  - `test/[id].tsx`: the test
  - `results/[id].tsx`: results
- `app/src/lib/`
  - `api.ts`: talks to the server
  - `storage.ts`: saves tests on the phone
  - `files.ts`: camera, photos and PDF picking
- `server/src/`
  - `app.ts`: the `POST /api/tests` endpoint
  - `generate.ts`: the Gemini request
  - `prompt.ts`: what we tell the AI
  - `quiz.ts`: checks and shuffles the answers

## Running it

You need [Node.js](https://nodejs.org) 20 or newer, and the **Expo Go** app on your phone
(App Store / Google Play).

**1. Start the server** (in one terminal):

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

`.env` starts with `MOCK_AI=1`: the server then always returns a sample biology
test without calling the AI. That's free, and enough for working on the app.

To use the real AI, get a free Gemini API key at
[aistudio.google.com/apikey](https://aistudio.google.com/apikey).
In `.env`, set `GEMINI_API_KEY=...` and `MOCK_AI=0`, then restart the server.
The free tier has a limit on requests per minute and per day. If you hit it,
the app says so; wait a bit and try again. **Never commit `.env`**, because it's in `.gitignore` for a reason.

**2. Start the app** (in a second terminal):

```bash
cd app
npm install
npx expo start
```

Scan the QR code with your phone's camera (iPhone) or with Expo Go (Android).
Your phone and computer must be on the **same Wi-Fi**. The app finds the server
automatically on the computer running `npx expo start`. Press `w` to open it in
the browser instead.

## Checks

```bash
cd server && npm test && npm run typecheck
```

```bash
cd app && npm run typecheck
```

## Ideas for what's next

- A "focus on my mistakes" retake that only asks the questions you got wrong
- Rename a test, or add more material to an existing one
- A timer mode, for practicing under exam conditions
- Share a test with a friend
- Put the server online (e.g. Render or Railway) so the app works away from home Wi-Fi
