# Study Tests

A phone app that turns your study material into a practice test.

Take photos of your notes or textbook, or add a PDF. The app makes a
multiple-choice test whose questions come only from what that material says.

You choose what the questions check:

- **Facts:** definitions, names, dates and numbers from the material.
- **Understanding:** why and how things happen, what changes if something is
  different, and using an idea in a new situation.
- **Mix:** about half of each.

Three ways to take a test:

- **Practice:** see right away whether each answer was right, with a short explanation.
  On a wrong answer, **Explain more** asks the AI for a fuller explanation with an
  example. It's saved, so it opens instantly next time.
- **Exam:** timed (1 minute per question). You see your results only at the end, like
  a real exam, and it hands in automatically when time runs out.
- **Mistakes only:** practice just the questions you got wrong last time, until none are left.

**Explain in your own words** goes further: the app asks up to five open questions
from the test, you write the answers yourself, and the AI says whether you understood,
what's missing, and what a good answer looks like.

Each test has a page with your best and last score and a chart of your scores over
time. The home screen shows your overall stats.

```
[ Home ]  ->  [ New test ]  ->  [ Test page ]   ->  [ Test ]     ->  [ Results ]
stats,        photos / PDF,     scores chart,       practice,        score, review
saved tests   # of questions,   start practice /    exam (timed) or  of mistakes,
              type, difficulty  exam / mistakes     mistakes only    practice mistakes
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
  - `tests/[id].tsx`: a test's page (scores, chart, start buttons)
  - `take/[id].tsx`: taking the test (practice, exam or mistakes)
  - `results/[id].tsx`: results
  - `explain/[id].tsx`: explain in your own words
- `app/src/lib/`
  - `api.ts`: talks to the server
  - `storage.ts`: saves tests on the phone
  - `files.ts`: camera, photos and PDF picking
  - `scoring.ts`: scores, mistakes and stats (unit tested)
  - `own-words.ts`: picks which questions to explain (unit tested)
- `server/src/`
  - `app.ts`: the endpoints (`/api/tests`, `/api/explain`, `/api/open-questions`, `/api/grade`)
  - `gemini.ts`: sends a request to Gemini and handles its errors
  - `generate.ts`: making a test
  - `prompt.ts`: what we tell the AI when making a test
  - `explain.ts`: "Explain more" for a wrong answer
  - `own-words.ts`: makes open questions and grades written answers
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

## Installing on an Android phone (no PC needed afterwards)

This puts the server online and installs the app on the phone as a real app,
so it works anywhere with internet. You need a computer only once, to start the build.

**1. Put the server online (Render, free)**

1. Sign up at [render.com](https://render.com) with your GitHub account.
2. Click **New → Blueprint** and pick this repository. Render reads `render.yaml`.
3. When it asks for `GEMINI_API_KEY`, paste your Gemini key, then click **Apply**.
4. When it's deployed, open `https://<your-service>.onrender.com/health` on your phone.
   It should show `{"ok":true}`.
5. If your address isn't `https://study-tests-server.onrender.com`, put your address in
   `app/eas.json` (`EXPO_PUBLIC_API_URL`) and commit it.

The free server sleeps after about 15 minutes without use, and the first request
afterwards takes up to a minute. Before showing the app to someone, open the `/health`
address once to wake it up.

**2. Build the app (Expo EAS, free)**

1. Create a free account at [expo.dev](https://expo.dev).
2. On your computer:

   ```bash
   cd app
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest build --platform android --profile preview
   ```

   Answer **yes** when it asks to create a project and to generate a keystore.
3. The build runs on Expo's servers (about 10–20 minutes). At the end you get a link
   and a QR code. Open it on the phone, download the `.apk` and install it. Android
   asks you to allow installing apps from your browser; allow it.
4. The build adds a project ID to `app/app.json`, so commit that change.

## Checks

```bash
cd server && npm test && npm run typecheck
```

```bash
cd app && npm test && npm run typecheck
```

## Ideas for what's next

- A "focus on my mistakes" retake that only asks the questions you got wrong
- Rename a test, or add more material to an existing one
- A timer mode, for practicing under exam conditions
- Share a test with a friend
- Put the server online (e.g. Render or Railway) so the app works away from home Wi-Fi
