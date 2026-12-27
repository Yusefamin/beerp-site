# BeERP website

Landing page for the BeERP ECR, in English and Saudi Arabic. Plain HTML, CSS and JavaScript, with no framework and no dependencies.

| File | What it is |
| --- | --- |
| `index.html` | English page |
| `ar.html` | Arabic page, right to left |
| `terms.html`, `terms-ar.html` | Terms and conditions |
| `assets/` | Scripts, styles, logo and the riyal symbol font |
| `src/screens/` | The page (`Main`, `MainAr`) and every app screen used in the live demo |
| `src/runtime.js` | Draws the screens |
| `build.mjs` | Rebuilds the pages and `assets/` from `src/` |

## See it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Change something

Edit a file in `src/screens/`, then run:

```
node build.mjs
```

`src/prerender-*.html` is the first paint, shown before the scripts load. If you change text on the page, open the site and update those files too, or delete them to skip the first paint.

## Put it online

Any static host works. Upload the folder as it is, or turn on GitHub Pages for the `main` branch, root folder.

## Before going live

- The sales, prices and cash totals are sample data.
- Confirm the phone number, email and the line about sending invoices to ZATCA.
- The terms text comes from the app's Terms screen and needs a legal check.
