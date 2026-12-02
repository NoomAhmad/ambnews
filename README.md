# News site template (AMB NEWS design) — live Somali-language news via GitHub Actions

Plain HTML + CSS + JS. No framework, no build step. English is the default language.

```
index.html            page shell
site.config.js        <- brand, logo, phone/email, social links, default language
news.config.json      <- which Somali news feeds to pull + category keywords
data/news.js, data/videos.js   generated news + videos (empty in the repo; filled by the Action)
js/content.js         all UI text (ar / en / so) + services catalogue
js/app.js             page logic      js/runtime.js  tiny hooks + DOM runtime
css/style.css         styles          assets/        logos
scripts/fetch-news.mjs        downloads RSS feeds -> data/news.js
.github/workflows/pages.yml   runs the script every 30 min and deploys to GitHub Pages
```

## Go live on GitHub (about 2 minutes)
1. Create a repo and push this folder to the `main` branch.
2. Settings -> Pages -> Build and deployment -> Source: **GitHub Actions**.
3. Actions -> "Update Somali news and deploy" -> **Run workflow**. After that it runs by itself every 30 minutes.

Your site appears at `https://<user>.github.io/<repo>/`.

## Preview locally
    node scripts/fetch-news.mjs      # needs internet; writes data/news.js

Then open `index.html` (double-click works; inline video playback needs the site to be served over https, e.g. GitHub Pages — locally use the "Watch on YouTube" link). With an empty `data/news.js` the page shows the built-in sample articles.

## Somali news sources
| Source | Status |
|---|---|
| BBC Somali — `https://feeds.bbci.co.uk/somali/rss.xml` | **enabled** (official BBC World Service feed, Somali language) |
| Radio Ergo, SONNA, Goobjoog, Caasimada Online | added but **disabled** — I could not confirm their feed URLs |

Test every feed (including disabled ones) before turning it on:

    node scripts/fetch-news.mjs --check

Fix the URL if one says `HTTP 404`, then set `"enabled": true` in `news.config.json`. Add any other Somali outlet with its RSS URL the same way. Radio programme pages (`/bbc_somali_radio/`) are skipped automatically.

BBC Somali has a single feed, so stories are sorted into Politics / Sports / Economy / Health / Culture by Somali keywords (`classify` in `news.config.json`). Anything unmatched goes to "News". Edit the keyword lists to tune it.

## Videos (RSS)
A **Latest Videos** section appears automatically when the feeds below return videos (it is hidden otherwise). Clicking a thumbnail plays the video on your page (YouTube privacy-enhanced player); "Watch on YouTube" opens it on YouTube. The nav tab "Videos" scrolls to it.

| Channel | Status |
|---|---|
| BBC News Somali (`UC_QuRsbRQpaC4iS8WlxW0NA`) | **enabled** |
| SBC Somali TV (`UC08whKX37ZuiGe8kjCImSmQ`) | **enabled** — ID taken from a Wikipedia citation; check it with `--check` |
| Your own channel | placeholder, disabled |

**Add a YouTube channel:** every channel has an RSS feed at
`https://www.youtube.com/feeds/videos.xml?channel_id=UC...`
It needs the channel ID (starts with `UC`), not the @handle. To find it: open the channel on YouTube, right-click -> View page source, search for `externalId`. Then add it under `"videos" -> "feeds"` in `news.config.json` and set `"enabled": true`. YouTube Shorts are skipped by default (`"excludeShorts"`).

Other RSS feeds with video items (`<enclosure>` or `<media:thumbnail>`) work too; they open on their own site instead of playing inline.

Test everything with `node scripts/fetch-news.mjs --check`.

## Auto-translation (Somali -> English + Arabic)
When someone switches to English or Arabic, every headline, summary, ticker line and video title switches too. The translation is done ahead of time by the GitHub Action (not in the visitor's browser), so switching is instant and nothing is sent from your visitors' devices. The hero line then says "machine-translated from Somali".

- Already-translated strings are cached between runs (`.cache`, via `actions/cache`), so each 30-minute run only translates *new* stories.
- If a translation fails, that story simply stays in Somali.
- Settings: `"translate"` in `news.config.json` (`enabled`, `to`, `provider`, `maxChars`).

| Provider | Notes |
|---|---|
| `google-web` (default) | no key needed; unofficial Google endpoint, so it can be rate-limited or change without notice |
| `mymemory` | no key; free daily quota is small |
| official Google Cloud Translation | **most reliable.** Add a repository secret named `GOOGLE_TRANSLATE_API_KEY` (Settings -> Secrets and variables -> Actions -> New repository secret). It is used automatically; a few hundred headlines a day cost only cents. |

Machine translation of Somali is not perfect — names and idioms can come out wrong. Keep the Somali original available (it is, via the language switch).

## Header
The top menu is frosted glass, slides away when you scroll down so people can read, and slides back as soon as you scroll up (or reach the top, or click in the search box). Styles: `.site-header` in `css/style.css`.

## Customise
- Brand / contacts / default language (`"en"`, `"so"`, `"ar"`): `site.config.js`
- Wording and translations: `js/content.js` (`cz` = interface strings)
- Colours: CSS variables at the top of `css/style.css` (`--navy`, `--red`, ...)

## Notes
- Headlines and summaries are in Somali whichever interface language is selected; the interface and category names are translated.
- Every story links to its original page and shows the source name. BBC's RSS feeds are offered for personal, non-commercial use, and other outlets have their own terms — check them before using this on a commercial site.
- The Videos / Live TV / Services / Order sections are the original demo content; edit or remove them in `js/app.js` and `js/content.js`.
