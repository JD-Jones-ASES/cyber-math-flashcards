# Cyber Math Flashcards

A small, dependency-free math trainer in the browser. Pick operations, a number range, and whether the missing value is the result, an operand, or a mix. Then drill until you end the session.

This is a rebuild of an older two-page prototype. The concept is the same; the implementation is a single-page app with shared math logic, keyboard-friendly controls, and no third-party services.

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

1. Select one or more operations: addition, subtraction, multiplication, division.
2. Choose a number range (`1–5` through `1–20`).
3. Choose a question type:
   - **Missing result** — `5 + 3 = ?`
   - **Missing operand** — `? + 3 = 8`
   - **Mixed** — either form
4. Start the session, type a whole number, and press Enter.
5. After an incorrect answer, the correct value is shown. Press Enter (or Next) to continue.
6. Escape or **End session** opens a short summary.

Last-used settings stay in `localStorage` on that browser. Nothing is sent anywhere.

## Files

```
index.html      Setup, practice, and summary views
app.js          UI and session flow
math.js         Question generation and scoring
styles.css      Layout and theme
favicon.svg     App icon
test/           Node tests for math.js
```

Subtraction stays non-negative. Division is generated from factors so the quotient is always a whole number; the dividend may therefore be larger than the selected range.

## Tests

Node 18+ is enough. No install step.

```bash
npm test
```

## License

MIT License. Copyright (c) 2025-2026 JD Jones. See [LICENSE](LICENSE).
