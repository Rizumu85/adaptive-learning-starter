# Bookshelf Homepage: Integration Contract

Use when a learner has several reading editions and wants one entry point. The shelf shows real book covers in a row like a paper notebook app; the centered book is raised, others lean back slightly; clicking the centered book opens its contents in a new browser tab, so the shelf stays where it was. It only helps find a book and a chapter; it does not add introductions, statistics, or promotion.

## Files

`<skill>/assets/bookshelf/` is a complete static site. Copy the folder to a new location (not inside a book project):

- `index.html`, `assets/library.css`, `assets/library.js`: runtime.
- `books.example.json`: copy to `books.json` and replace the sample book.
- `covers/`: one real cover per book (`<id>.webp`), and optionally a small spine image (`<id>-spine.webp`) for the top of the spine.
- `tools/check_books.py`: checks required fields, duplicate ids, image files, and, when `preview.local.json` exists, that each chapter file exists locally.
- `tools/preview.py`: a read-only local server on 127.0.0.1. It serves the shelf and maps `/readers/<id>/` to the book projects listed in `preview.local.json` (copy `preview.local.example.json`), exposing only their `local-reading/` and `assets/` folders.
- `src/library.ts`: editable source. After changing it, run `npm ci` and `npm run build`; do not edit the generated JavaScript.

When the shelf is published on a private host, keep the host configuration, access checks, and upload tools in the shelf project (for example a `deploy/` folder beside `index.html`), never inside one of the books. Each book project only builds its own reading edition; the shelf project stages and uploads every book from there, so finishing or archiving one book never strands the site.

`books.json` cannot be read from `file://`; open the shelf through `tools/preview.py` or a web host.

## books.json

- `library.name`: the title shown on the shelf page. `library.mark` (optional): a short mark the reader chrome shows before 书架 in every book's top bar (see `reader-chrome.md`). `library.storageKey`: a short unique key; the last opened book is remembered under it on the reader's device. `library.searchFrom`: from this many books on, a search box and category rows appear. Each row keeps its own current book in the middle, with the category name and that book's title and author above the row; a single title at the top would name a book in some other row. Book size stays the same however many rows there are; the page grows longer instead, and a line of category names beside the shelf title jumps to each row (the row in view is darker; ↑ ↓ move between rows, ← → between books). The mouse wheel turns books only while the pointer is on a book, and one continuous scroll does one thing: a page scroll that started over empty space keeps scrolling the page when books pass under the pointer. Search folds traditional, simplified and Japanese shinjitai characters to one form on both sides (`tools/make_hanzi_fold.py` writes the table from OpenCC), and waits for an input method to commit before filtering.
- Each book: `id` (stable, lowercase with hyphens), `title`, `author`, optional `originalTitle`, `subtitle`, `translator`, `edition`, `category`.
- Titles follow one rule on every book: `title` is the name in the reader's language (for a Chinese-reading shelf, the Chinese title, or a short Chinese name when the book has none) and goes on the spine; `originalTitle` holds the original-language title, shown as small text under it (`Original Title · Author 著`) and included in search; `subtitle` is only a real subtitle of the book, never the original title or a translation of the title.
- The order of `books` is the order on the shelf. Insert a new book beside the books of the same `category` (or the nearest subject when its category is new), keeping each category together and placing closely related books next to each other (two anatomy books, two illustrators' art books). Do not append it at the end by default. Keep categories few and broad: once category rows appear, a category holding one book stands alone in its own row, so give every category at least two books and fold a lone book into the nearest broader category (a manga-craft book and a game-design book become one "创作与设计" row). `tools/check_books.py` reports a one-book category.
- `size` in millimetres (`width`, `height`, `thickness`) sets proportions; every book is shown at the same height.
- `cover.src` and `cover.fit` (`cover`, or `contain` for a cut-out figure); `spine.color`, `spine.ink`, optional `spine.art` and `spine.author`.
- `volumes` (a set of several volumes kept as one book, such as a four-volume series): the set stays one entry and one stop on the shelf. Its volumes stand stacked in that slot, the first in front and the others offset behind it to the right, spreading a little when the set is centred; one swipe, wheel step or arrow key moves past the whole set, the line under it says `4 册一套`, and searching for any volume's title finds the set. List the volumes front to back as `{title, cover, ratio}`: the first one's `cover` is the book's own `cover.src` (its `title` may be omitted; the spine then shows the book's title), later ones use `covers/<id>-v2.webp` to `-v9.webp`, and `ratio` is that cover's width ÷ height. A private site must allow those cover names too (the Worker's cover pattern), and the set's contents page follows Series contents in `reader-chrome.md`.
- Contents: either `directoryUrl`, which sends the reader to the book's own contents page, or `reader` plus `chapters` (`no`, `title`, `pages`, `href` relative to `reader`, optional `status: "pending"` for unfinished chapters, shown grey).

## Publishing Registry

A private shelf needs each book registered in several places: the staging allowlist, the upload scopes and directory order, the Worker's entry redirects, path prefixes, cover pattern and seen-chapter list, the shelf staging checks, the tests, `books.json` and the local preview map. Adding one book touched five files in eleven places on one shelf, and the test suite's fake storage answers every key, so a test that a `.png` path is "not published" passes falsely while `.json` and `.pdf` paths fail correctly only because the Worker has no content type for them. Keep one registry instead: a single list of `{id, URL slug, project folder, reader directory, contents page, authorized pages or the chapter-config file that lists them, optional checks and budgets}` that the staging script, the upload script, the Worker (bundled as a JSON import), the tests, the local preview and the catalogue check all read, so a new book is one entry plus one cover. Derive the Worker's redirects, prefixes, cover names and seen-chapter list from it, and run the Worker tests once per registered book. When introducing the registry, compare the old and new Worker on a matrix of paths and the old and new staged page lists before deploying. Until a shelf has that, write the list of places to edit in its `deploy/README.md` and tick them off. In the Worker tests, prove exclusion only with paths the Worker rejects on its own rules (no content type, hidden segments, unknown prefixes), and assert that the storage read count did not change, not with extensions the fake storage would serve.

## New Chapters

On a signed-in private site, when a book whose contents page embeds the reader chrome's chapter list has chapters the reader has not yet seen on that contents page, the line under the centered book adds `新增：…` in small accent text. Opening the book's contents page clears it. If the reader never opens it, it disappears three hours after it first appeared and those chapters count as seen; a further new chapter restarts the three hours (the record keeps `shown` and `shownAt` for this). The shelf reads the list from each book's `directoryUrl` page and the reader's record from `/api/seen/<id>` (see "New chapters" in `reader-chrome.md`); `books.json` chapter lists are not used for this. Add `?preview-new` to the shelf URL to see the line on every book without writing anything. Local previews without the endpoint show nothing. Nothing is drawn on the books themselves.

## Last Read

The shelf shows no last-read line: the user asked (2026-10-28) to keep the last-read position only on each book's contents page (the `继续阅读` page corner and the `上次` mark, see "Last read" in `reader-chrome.md`). Do not add it back to the shelf.

## Look and Motion

The shelf follows the paper presets: flat colors, a real cover on the front face, a vertical title on the spine, a thin paper-colored page edge and top, a soft contact shadow on the cover plus a fainter shadow on the wall behind the book. A book with its own contents page (`directoryUrl`) opens in a new tab (the script opens it with `window.open`, and only navigates the shelf's own tab when the browser blocks the new tab, laying the paper veil in that case). Books are not `href` links, so hovering one does not make the browser show a URL in its corner: each book is `<a class="book" role="link" tabindex="0">`, and the script handles Enter and Space like a click, a middle click or a Ctrl/⌘/Shift click as "open now"; a book whose contents the shelf renders itself opens in place. The cover is never enlarged. The centered book's contents page is prefetched after it stays centered for 600 ms (not prerendered: a prerendered page only serves a navigation in the same tab). Wheel, drag, arrow keys, and Tab move between books.

Nothing on the shelf may move because of which book is centered or because the page has just appeared:

- The title block above a row reserves the height of the tallest title-and-byline in that row at the current width (measure every book of the row, write the result as the block's `min-height`, never below the stylesheet's floor, and measure again when the width, the fonts, or a "new chapters" note changes). Otherwise centering a book whose byline wraps to a second line pushes that row and every row below it down.
- When the rows are first placed, and again when the shelf is shown after a visit to a book, each book appears already in its place: choose each row's centered book with transitions switched off for that moment. A layout read between building the rows and choosing the centered book otherwise starts a transition from the "no book centered" state.
- Arriving at the shelf from another page skips the cross-page view transition (`pagereveal` → `viewTransition.skipTransition()`, registered in the page head so it runs before the first frame). The transition shows a flat snapshot of the page; on iPhone the row's perspective is missing from that snapshot, so the side books look upright until the transition ends. The rows already wait for their covers and fade in, so the page needs no transition of its own. Leaving the shelf keeps the transition.

The page's tab icon is the bookshelf icon in `index.html` (three spines in teal, slate, and gold); reading editions use the single-book icon from the reader chrome (see "Tab icon" in `reader-chrome.md`). Do not give a book page the shelf icon.

Typography uses the learner's reading preset when the fonts are installed and falls back to system fonts otherwise. Keep the page free of welcome text and cards.

## Verify

Run `python tools/check_books.py`, open the shelf through the preview server at desktop and 375px, move between books with click, wheel, drag, and keyboard, open a book with a contents page and one with `directoryUrl`, return with the browser back button, and confirm the console shows no errors.
