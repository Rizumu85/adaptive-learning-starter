# Text fold motion (archived)

The reader chrome's folded reading (2026-10-28 to 2026-12-06) is retired: readers found clicking every paragraph open tiring, and the chrome now lights the sentence under the pointer instead (`references/reader-chrome.md`, "Sentence under the pointer"). The fold motion is kept here for reuse elsewhere.

Open `demo.html` in a browser and press `折叠` in the top bar, then click a paragraph to unfold it.

## What it does

- A switch shows only the marked key sentences of each paragraph (`p[data-fold]` with `.rc-brief` / `.rc-rest` sentence spans); clicking a paragraph opens it in place, and a small caret folds it back.
- The motion follows TextFold (github.com/chenxiachan/textfold) without touching the text's layout. Before the change it measures every key-sentence character with ranges, applies the change, then measures again. A copy of each character flies from its old place to its new one on a layer above (spring curve), while the real key sentences stay transparent. When the copies land, the real text returns.
- The added sentences fade in (folding fades them out first) and the paragraph height eases.
- After opening, the key sentences settle to a lighter ink over about 0.9 s, so the eye goes to the new text.
- Only paragraphs on screen move, at most 16. With reduced motion they only fade.

## Reusing it

- `text-fold.js` is the block as it ran in `reader-chrome.js`. It expects a `.rc-bar .rc-tools` container for its switch, and a click handler that flips the switch's `aria-checked` and dispatches `change` (the demo has a stand-in).
- The part worth lifting is `glyphs()` plus `fold()`: measure, change, measure, fly copies. It works for any change that moves the same characters to new places, such as reflowing a list or switching a summary view, as long as the characters keep their order.
- `text-fold.css` holds the fold states and the flying layer (`.rc-fly`, `.rc-flying`).
