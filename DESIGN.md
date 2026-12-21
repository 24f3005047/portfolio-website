# Design rules

Use this file when you, or an AI tool, change the site. It keeps new parts in step with the old ones.

## The idea

The page is one day. It starts at 11 at night, the hour when most of the code was written, and ends at dusk.
One dot always means one line of code. Dots are lights at night, ink in the charts, a statue in the first
project, and birds at the end. Nothing on the page moves or glows without meaning something.

If a new section does not need a dot, leave the dots out of it.

## Colour

| Name | Value | Use |
| --- | --- | --- |
| `--night` | `#081626` | Night sky, text on amber |
| `--mist` | `#e8eef1` | Daylight background |
| `--ink` | `#0f2130` | Text and dark buttons by day |
| `--ink-2` | `#435767` | Second level of text by day |
| `--moon` | `#f4efe4` | Text at night |
| `--lamp` | `#ffb950` | One lit thing at a time: the main button, a key date |
| `--ember` | `#9c4a06` | Links under the pointer, by day |
| `--dusk` | `#1c2338` | Footer |

Languages keep their colour everywhere: HTML `#d06a08`, CSS `#1f5f8f`, JavaScript `#12293c`, Python `#2a8c7d`.

Projects may bring their own colour. Krishna Fiber is black. Nail Art Studio is pink, `#ff8f97`. Sangam Unique
Collection is deep purple, `#2a0b5e`, with its WhatsApp message in light green, `#dcf8c6`.

## Type

One family, Mona Sans, at two widths. Headings are wide and tight: weight 600, stretch 114 to 125%, letter
spacing -0.028 to -0.04em, line height 1 to 1.1. Text is normal width, weight 400 to 450, line height 1.22 for
the largest sentences and 1.5 for the smallest. Code appears only in the small panel that shows a line.

Text people need to read is 16 px or more. Labels in the charts may go down to 13 px, and notes on a phone held
sideways to 14 px.

## Layout

- Text lines up with `--edge`. Full pictures run to the side of the window.
- The opening words stay in place and fade while the hills move on. They never slide under the menu.
- Every section has its own layout. Do not repeat one, and do not use rows of equal cards.
- Space between sections is `--between`.
- The page must work from 320 px wide to a 4K monitor, and on a phone held sideways.
- A phone's browser hides part of the window behind its bars. Compose for the part you can see: use `--svh`, not `vh`.
- When a phone turns or a window changes size, the reader stays at the same place (`keep` in `page.js`).

## Movement

- Scrolling is the browser's own. Only the picture follows it.
- Things arrive once: 16 px up, 0.8 s, `cubic-bezier(0.16, 1, 0.3, 1)`.
- Under the pointer, colour changes. Position and size do not.
- A pressed button shrinks to 97%.
- The lights, the birds and the films run by themselves, without play or pause buttons. A film runs while it is on
  screen and stops when it leaves.
- With "reduce motion" switched on, nothing flies, drifts or plays by itself.
- Every moving part has a still version for browsers that cannot draw it. A new one needs a still version too.

## Words

- Plain English, short sentences, first person.
- Say what a thing does for the person using it, then how it was made.
- Only facts. Each number comes from the code and can be checked. No invented clients, quotes or results.
- Say so when a screen shows sample data.
- Buttons are verbs, two to four words: "See my work", "Read the code".

## Do not add

Badges, small capitals above headings, numbered sections, rows of statistics, gradient text, glass panels,
purple glows, stock icons, or a cookie notice (the site stores nothing).
