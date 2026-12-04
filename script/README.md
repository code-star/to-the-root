wrote a Playwright crawler, mirror.mjs, that renders each page in a real browser and saves the resulting DOM with all scripts removed.

bash
npm i playwright cheerio
npx playwright install chromium   # or: CHROME=1 to use installed Chrome
node mirror.mjs https://totheroot.io/ mirror

What it does

Seeds the crawl from sitemap.xml (if present) plus the start page, then follows every same-origin link it finds in the rendered DOM.
Scrolls each page to trigger lazy-loaded images, then waits for the network to go idle.
Saves images, CSS, fonts and media as the browser loads them, including external hosts (stored under _ext/<host>/). It rewrites url(...) references in CSS to relative paths.
Strips <script>, <noscript>, preload tags and on* handlers.
Rewrites links to relative .../index.html paths, so the mirror works from file:// as well as from a server.

Check afterwards

Serve it with python3 -m http.server -d mirror and test with JS disabled.
Routes that nothing links to (hidden or hash-only routes) won't be found unless they're in the sitemap. Add them to the queue by hand if you know them.
Content behind interaction (tabs, "load more", modals) won't be captured unless it's already in the DOM.
Run grep -r "https://totheroot.io" mirror to catch any leftover absolute links, for example in inline JSON or meta tags.
Fonts or images that CSS never requested during the crawl, such as unused @font-face rules, are not saved.

If a page comes out blank or wrong, tell me which one and I'll adjust the script, for example to wait for a specific selector.
After mirroring, run the clean-up codemods in `codemods/` (see codemods/README.md).
