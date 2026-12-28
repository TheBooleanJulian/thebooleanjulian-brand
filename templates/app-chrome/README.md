# App chrome

Three small files that give a web app or desktop UI the standard dark/light toggle, footer and version label. Vanilla JS and CSS, no dependencies, no build step.

## Files

- `chrome.css`: palette (copied from `tokens/unified.json`), toggle and footer styles.
- `chrome.js`: theme choice, toggle wiring and version label. Keep it in `<head>` so the theme applies before first paint.
- `footer.html`: the footer markup, placed at the bottom of `<body>`.

## Use

1. Copy the three files into the app's static folder with their names unchanged.
2. In `<head>`:

```html
<meta name="tbj-version" content="1.0.0">
<link rel="stylesheet" href="chrome.css">
<script src="chrome.js"></script>
```

3. In the header, add the toggle:

```html
<button type="button" class="tbj-theme-toggle" id="tbj-theme-toggle">Light</button>
```

4. At the bottom of `<body>`, paste the contents of `footer.html`.

## Single-file tools

Paste the contents of `chrome.css` into a `<style>` block and `chrome.js` into a `<script>` block. Nothing else is needed.

## Rules

- Set the version in the `tbj-version` meta tag. Bump it with each release tag.
- Do not change the colours in `chrome.css` by hand. If the brand tokens change, update the file from `tokens/unified.json` in `thebooleanjulian-brand`.
- The footer text is fixed: "Built by TheBooleanJulian".
