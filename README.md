# Project

A mobile app that turns your study material into a practice test.

## The idea

You upload your notes, textbook pages or PDFs, and the app makes a
multiple-choice test whose questions come only from what that material says.

```
[ Upload ]  ->  [ Settings ]  ->  [ Test ]  ->  [ Results ]
photos / PDF    how many         one question   score, what you got
of your notes   questions        at a time      wrong, correct answers
```

## Decided so far

- **Questions fit the material.** Every question comes from what the uploaded files say.
- **Multiple choice only.** 4 options, one correct answer, and the app grades it right away.

## Proposed (not confirmed yet)

- Several files per test (for example, 5 photos of one chapter).
- A settings step before the test: number of questions, maybe easy/medium/hard.
- Results screen explains each wrong answer, based on the material.
- Past tests saved on the phone. No accounts at first.
- The app talks to our own small server, and the server talks to the AI model.
  That keeps the AI key secret, because anything inside the app can be pulled out.

## Still open

- How to build it:
  - A: React Native (Expo) + Node.js
  - B: Flutter + Python
  - C: a website that works like an app
