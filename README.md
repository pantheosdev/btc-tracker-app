# BTC Holdings

A personal Bitcoin holdings tracker (IBIT, FBTC and Bitcoin itself), published here so it can be added to a phone's home screen.

**Open:** https://pantheosdev.github.io/btc-tracker-app/

**On iPhone:** open it in Safari, tap Share, then **Add to Home Screen**. Always open it from that icon: the icon keeps its own saved data, separate from Safari.

Your trades are saved only in the browser on your device. Nothing is uploaded, and this site never receives them. The page fetches public prices, sending only ticker symbols and dates.

| File | What it is |
|---|---|
| `index.html` | The tracker |
| `sw.js` | Lets the app open without signal. It keeps a copy of the page only, never of prices |
| `manifest.webmanifest`, `*.png` | The home-screen name and icon |
