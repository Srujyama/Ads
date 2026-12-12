# The house system, as code: the working parts

The type scale, forms, rows, tabs and frame behind isokra.ai and its console.
Choose the medium and layout for the product. These are working controls and two examples of distinct design choices. `craft new <dir>` copies the supporting modules, stylesheet and fonts into `house/`.

```
house.css     tokens, type, the frame, records, marks, motion, the phone
marks.js      draw this product's own marks from small grids of characters
house.js      the phone menu, arrow keys on tabs, marks that come in once
fonts/        Red Hat Display, Text and Mono (open licence, in OFL.txt)
projects/     local directory of working sites, design references and source repositories
index.html    a page that tells: nine flights to the Moon, from flights.json
tool.html     a tool people work in: a list of things to buy (add ?sample)
drive.mjs     37 checks that both examples work
```

See them: `craft serve kit/house --port 4317`, then open `/projects/`. Both sites link back to the index. Prove them: `craft drive kit/house/drive.mjs http://127.0.0.1:4317/`.

## Start a page

```html
<link rel="stylesheet" href="house/house.css" />
<body class="cr-page">            <!-- or cr-tool for an app screen -->
  <header class="cr-top">…</header>
  <main>
    <header class="cr-wrap cr-pagehead">
      <h1 class="cr-display">The answer, with its number. <span class="cr-beat">The second beat.</span></h1>
      <p class="cr-lead">One or two sentences.</p>
    </header>
    <section class="cr-wrap cr-sec">
      <h2 class="cr-head">A plain sentence.</h2>
      … this section's one working object …
    </section>
  </main>
```

Choose the structure from the task. Reuse controls where they fit. Set the type, surface, artwork, layout and behaviour together. Nine Flights uses a reading spread and a scaled chart. Wants keeps purchasing, editing and undo within the item list.

## The classes

| For | Classes |
|---|---|
| Type | `cr-display` + `cr-beat`, `cr-head`, `cr-lead`, `cr-small`, `cr-muted`, `cr-num`, `cr-mono`, `cr-prose` |
| Actions | `cr-btn` (`is-quiet`, `is-large`), `cr-act`, `cr-link` |
| Forms | `cr-form`, `cr-field`, `cr-input`, `cr-check`, `cr-error` |
| Frame | `cr-top`, `cr-brand`, `cr-name`, `cr-nav` (`is-left`), `cr-top-acts`, `cr-menu` + `cr-sheet`, `cr-wrap`, `cr-foot` |
| A page | `cr-pagehead`, `cr-acts`, `cr-sec`, `cr-split`, `cr-close` |
| A tool | `cr-tabs` > `cr-tabs-in` > `cr-tab`, `cr-main`, `cr-answer`, `cr-first` |
| Records | `cr-rows` > `cr-row` (`cr-row-main`, `cr-row-name`, `cr-row-note`, `cr-row-end`), `cr-fact`, `cr-sheet-of` |
| Marks | `cr-mark` (`is-pale`, `is-flag`), `cr-marks`, `cr-tally`, `cr-wash`, `cr-mark-btn`, `cr-say` |
| Rarely | `cr-table`, `cr-code` |

## Materials

The base stylesheet is deliberately spare. Product styles can add depth, texture, imagery or dense tool chrome when those help with the task. If the controls work but the page still feels generic, revisit the composition in `HOUSE.md`.
