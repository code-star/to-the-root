# Mirror codemods

Post-processing for the static mirror made by `../mirror.mjs`. These codemods edit every HTML page in place and remove or fix things that only worked in the original JS app:

| Transform | What it does |
| --- | --- |
| `remove-auth` | Removes Log In / Sign Up, the "log in to comment" prompt, and comment sections that have no archived comments |
| `prune-primary-nav` | Removes Events, Contribute and the search icon from the top bar (those pages are still reachable) |
| `static-interactions` | Turns like/comment counter buttons into plain elements |
| `unlink-tags` | Turns `#tag` links (which pointed to search) into plain labels |
| `strip-search-widgets` | Removes the search box, Filter, Sort and "More" from search/category pages |
| `contact-form` | Replaces the contact form with a read-only archive note |
| `remove-discord-link` | Removes the "Join our Discord" footer link |
| `fix-external-links` | Repairs links such as `../(https:/example.com/)/index.html` → `https://example.com/` |
| `trim-about-page` | Keeps only "About us" and "Our mission" on `/about` (drops the contribution sections) |
| `inject-overrides-css` | Links `/mirror-overrides.css` as the last stylesheet (mobile header, category bar, typography, etc.) |

The transforms are idempotent, so running them a second time changes nothing.

## Usage

```bash
cd script/codemods
npm install
node run.mjs              # apply to the mirror (repo root)
node run.mjs --dry-run    # only report what would change
node run.mjs --only=unlink-tags,fix-external-links
node run.mjs --root=/path/to/other/mirror
```

To change styling, edit `mirror-overrides.css` in the repo root. You don't need to re-run the codemods for that.
After re-mirroring the site with `mirror.mjs`, run the codemods again.
