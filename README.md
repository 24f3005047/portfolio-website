# Portfolio of Om Shiv Verma

A one-page website. It runs through one day: hills at night, where every light is a real line of code from
your public GitHub, then morning charts, your projects by daylight, and dusk.

There is nothing to install and nothing to build. It is plain HTML, CSS and JavaScript.

## See it on your computer

Double-click `index.html`. Everything works from the folder.

To see it exactly as it will run online, start a small server in this folder and open http://localhost:8000:

```powershell
python -m http.server 8000
```

## Change something

| You want to change | Where |
| --- | --- |
| Any text or link | `index.html` |
| Colours, sizes, spacing | `assets/css/site.css` (the main values are at the top) |
| A picture or a film | `assets/media/` (keep the file name, or change it in `index.html`) |
| The menu, switches, films and game | `assets/js/page.js` |
| The scroll story, charts and statue | `assets/js/scene.js` |
| How the hills, dots and birds are drawn | `assets/js/field.js` |
| How the page looks on paper | `assets/css/print.css` |
| Security rules and how long files are kept | `vercel.json` |

Read `DESIGN.md` before adding a section, so new parts match the old ones.

## Update the numbers after you write more code

The lights, charts and figures come from your public repositories. When you have pushed new work, run this in
this folder. It needs Python 3.10 or newer and git:

```powershell
python tools/build_data.py
```

It counts every line again and updates `index.html`, `assets/js/data.js` and `assets/js/lines.js`. Two sentences
in `index.html` are written by hand. The tool ends by printing both, with today's figures, so you can check them.

To add a project, add one line at the end of `PROJECTS`, near the top of `tools/build_data.py`, and run it again.
Its lights, its dots and its name in the chart appear by themselves. This website's own repository is left out on
purpose, because the site cannot count itself. The chart has room for five discs, so with
more projects the smallest ones share the last disc.

Visitors can read single lines of your code by pointing at a light. Lines that look like passwords, keys, phone
numbers or email addresses are counted, but their text is never included.

The statue has one dot for each line of Krishna Fiber. If that number changes, the statue still works: some
dots are shared or left out.

## If something cannot run

The moving scene needs WebGL2 and JavaScript. Without them, on paper, in a very small window, or if a script does
not arrive, the same page shows still pictures and every word stays readable.

## Put it online with Vercel

The folder is ready for Vercel's free plan, called Hobby. You need no Git and no command line:

1. Open [vercel.com/drop](https://vercel.com/drop) and sign in, or create a free account.
2. Drag this whole folder onto the page.
3. Type a project name, for example `om-shiv-verma`. It becomes your address: `https://om-shiv-verma.vercel.app`.
   If the name is taken, choose another one.
4. Press Deploy. You do not need to change any other setting.

Share the short address, the one with only your project name in it. Vercel also makes longer addresses for
testing, and those can ask visitors to log in.

To publish a change, open the project on vercel.com and drag the folder onto it again.

### Or publish with every git push

Put this folder in a GitHub repository, open [vercel.com/new](https://vercel.com/new), import the repository and
press Deploy. After that, each push updates the site.

In a public repository, everyone can see the email address your commits carry. To keep yours private, switch on "Keep
my email addresses private" in GitHub's email settings, and use the address GitHub shows there in your git settings.

### Good to know

- Your real address is filled in by itself. While publishing, Vercel writes it into `index.html`, `robots.txt` and
  `sitemap.xml` (see `buildCommand` in `vercel.json`), so previews on LinkedIn and WhatsApp find the picture. If a
  preview has no picture, open Environment Variables in the project, tick "Enable access to System Environment
  Variables" and publish again.
- Vercel's terms allow the free plan for personal or non-commercial use. If the site starts to bring you paid work,
  ask Vercel whether it still fits, or move to a paid plan.
- The free plan includes 100 GB of traffic a month. One full visit loads about 1.9 MB, so that is about 50,000 visits.
- The page may only load files from its own address (`Content-Security-Policy` in `vercel.json`). If you add a map, a
  form or visitor statistics from another company, add that company's address there, or the browser will block it.

## What is in the folder

```
index.html            the page
404.html              shown when an address does not exist
vercel.json           settings for Vercel
.vercelignore         files that stay off the website
assets/css, js        styles (one file is for printing) and scripts
assets/fonts          Mona Sans, with its licence
assets/img            icons, the share picture, stills for browsers that cannot draw the scene
assets/media          films and screenshots of the projects
tools/build_data.py   counts your code and updates the site
DESIGN.md             the design rules
```

## Credits

- Typeface: [Mona Sans](https://github.com/github/mona-sans), SIL Open Font License (see `assets/fonts/mona-sans-licence.txt`).
- Mountains in the Trekking Management screens: [photo by Daniel Leone on Unsplash](https://unsplash.com/photos/annapurna-mountain-peaks-in-nepal-g30P1zcOzXo).
- 3D Ganesha on the Krishna Fiber site: [Antique Ganesha by inciprocal](https://sketchfab.com/3d-models/antique-ganesha-46f25917718e48338536689c48b160d5).
- Design guidance: [taste-skill](https://github.com/Leonxlnx/taste-skill), [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) and [awesome-design-md](https://github.com/voltagent/awesome-design-md).
