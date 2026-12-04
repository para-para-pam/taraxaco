# Taraxaco demo document

This file is a sample you can open in Taraxaco. It is written to exercise CommonMark and the GitHub Flavored Markdown extensions: headings, paragraphs, emphasis, links, images, lists, quotes, code, rules, tables, tasks, strikethrough, autolinks, and footnotes.[^opening]

The meadow behind the name is a dandelion field. The app keeps the writing on this machine. Nothing in these paragraphs is sent anywhere. You can change a word, wait for the preview to refresh, and download the same PDF you are looking at.[^local]

A second paragraph sits here so a page has more than one block of body text. It talks about margins, type size, and the quiet pleasure of a line that breaks where you expect it to. The third sentence is long enough to wrap on A4 with the default measure, which is the point of including it.

A third paragraph follows after a blank line. Blank lines separate paragraphs. A line that ends with two spaces  
continues on the next line as a hard break. A backslash at the end of a line\
does the same thing.

## Headings

### Heading three

#### Heading four

##### Heading five

###### Heading six

Setext headings use underlines instead of hashes.

Setext heading one
==================

Setext heading two
------------------

## Emphasis and inline code

You can mark a word with _asterisks_ or _underscores_ for emphasis. Use **double asterisks** or **double underscores** for strong text. Combine them when you need _**both at once**_.

Strikethrough is a GitHub extension: ~~this clause was revised~~ and the replacement stays.

Inline code uses backticks, as in `pnpm dev`. A literal backtick is written with a longer fence: ``const tick = "`"``. Characters that would start syntax can be escaped: \*not emphasis\*, \[not a link\], and \# not a heading.

## Links

An inline link points at the [Taraxaco repository notes](https://example.com/taraxaco). A link with a title looks like [local preview](https://example.com/preview "Opens the preview notes").

Reference-style links keep the URL away from the sentence. Read the [style guide][style] and the [page setup][page] before you export.

Autolinks wrap a URL or address in angle brackets: <https://example.com/docs> and <hello@example.com>. GitHub autolink literals do not need brackets: https://example.com/gfm and hello@example.com.

[style]: https://example.com/style "Style guide"
[page]: https://example.com/page

## Images

Images use the same shapes as links. The remote examples below use a local placeholder rather than fetching the pictures. Embedded base64 PNG/JPEG images render locally.

![Dandelion field](https://example.com/dandelion.png "A field of dandelions")

![Reference image][meadow]

[meadow]: https://example.com/meadow.png "Meadow"

## Lists

A tight unordered list:

- First field note
- Second field note
- Third field note, with `inline code`

A loose unordered list, where each item is its own paragraph:

- The first loose item has enough text to stand as a paragraph.

- The second loose item is separated by a blank line, so the list is loose.

- Nested items belong to the item above them:
  - A nested bullet
  - Another nested bullet
    1. A numbered item inside the bullet
    2. The next numbered item

An ordered list can start at an arbitrary number:

1. Open the Markdown file.
2. Adjust the paper size.
3. Download the PDF.

4. This ordered list starts later.

5. Item fifty-seven
6. Item fifty-eight

Task lists are a GitHub extension:

- [x] Write the sample
- [x] Include every heading level
- [ ] Import this file and export it

## Block quotes

> A quoted sentence keeps the voice of the source. It can hold **strong** words, a [link](https://example.com/quote), and more than one line of thought.
>
> A second paragraph inside the quote is still part of the same block.

> Nested quotes stack.
>
> > The inner quote is for a remark about the remark.

## Code blocks

A fenced block can name a language:

```ts
function paperWidth(mm: number): number {
  return (mm * 72) / 25.4;
}

console.log(paperWidth(210));
```

A fence without a language is still a code block:

```
plain
  indented inside the fence
```

An indented code block uses four spaces:

    pnpm install
    pnpm test

## Tables

GitHub tables support a header row and column alignment. The colons in the separator row set the alignment.

| Syntax  | Shown |                Notes |
| ------- | :---: | -------------------: |
| Heading |  Yes  |           Levels 1–6 |
| Link    |  Yes  | Inline and reference |
| Task    |  Yes  |     Checked and open |
| Code    |  Yes  |    Inline and fenced |

A short table with one column:

| Field note         |
| ------------------ |
| Wind from the west |
| Pages stay local   |

## Rules and footnotes

A thematic break can be hyphens, asterisks, or underscores.

---

---

---

Footnotes are a GitHub extension. The meadow note sits at the end of the file.[^meadow] A second marker can share a longer definition.[^export]

[^meadow]: Dandelions are the namesake. The note stays attached to the sentence above.

[^export]: The preview and the download are the same PDF.

## Raw HTML

Markdown allows raw HTML. Taraxaco does not draw those tags in the PDF; they stay in the source only.

<!-- A comment is HTML and is not printed. -->

A line with an inline tag such as <kbd>Ctrl</kbd> is HTML as well.

<div>
  A fenced-looking block that is actually an HTML block.
</div>

## A closing passage

The last section is ordinary prose again, so the sample does not end on a table. Taraxaco is a local Markdown editor. You write here, the pages are laid out in the browser, and the file you save is the file you already saw.

Another paragraph closes the demo. It repeats no checklist. It only leaves a few more lines on the page so the final sheet is not a single orphaned heading, and so a reader who scrolls to the end still has a sentence to finish.

[^opening]: This opening note should be numbered one throughout the document.

[^local]: This second note should be numbered two; later notes continue with three and four.
