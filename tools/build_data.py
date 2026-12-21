"""
Rebuilds the numbers and lights on the portfolio from your public GitHub code.

    python tools/build_data.py

Needs Python 3.10+ and git. Nothing else to install.

What it does
  1. Clones each repository in PROJECTS into a temporary folder.
  2. Reads every non-blank line of HTML, CSS, JavaScript and Python with
     `git blame`, so each line knows when it was last committed.
  3. Writes assets/js/data.js (the lights and charts) and
     assets/js/lines.js (the text shown when someone points at a light).
  4. Updates index.html: the figures, wherever data-stat="..." is used, the
     project names in the chart, and the row of commit dots between
     <!-- log --> and <!-- /log -->.

To add a project: add one line at the end of PROJECTS and run it again.
"""

import base64
import collections
import concurrent.futures
import datetime as dt
import hashlib
import html as markup
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import urllib.parse

GITHUB_USER = "24f3005047"

# repository name on GitHub, name shown on the site. Oldest first: the newest stands nearest on the hills.
# This website's own repository (portfolio-website) is left out on purpose: the site cannot count itself.
PROJECTS = [
    ("trekking-management-application-", "Trekking Management"),
    ("stone-paper-scissor-game", "Stone Paper Scissors"),
    ("tic-tac-toe-game", "Tic Tac Toe"),
    ("nail-art-studio", "Nail Art Studio"),
    ("sangam-unique-collection", "Sangam Unique Collection"),
    ("krishna-fiber", "Krishna Fiber"),
]
LEAD = "krishna-fiber"           # its lines draw the statue, and its commits are shown as a row of dots
GAME = "stone-paper-scissor-game"  # its lines draw the shapes in the game
MOST_DISCS = 5                   # the chart by project has room for five on a phone; the smallest share the last

LANGUAGES = {".html": "HTML", ".css": "CSS", ".js": "JavaScript", ".py": "Python"}
LANG_ORDER = ["HTML", "CSS", "JavaScript", "Python"]

# Generated or third-party files. They are not your lines, so they are not counted.
SKIP_FILES = {"anime.umd.min.js", "tailwind.css"}

# Folders that a project's own build writes. They hold the same lines a second time.
SKIP_FOLDERS = {"sangam-unique-collection": ("public/",)}

# These files are counted, but their text is never shown on the site.
HIDE_TEXT_IN = {"business.js", "config.py"}

# Lines that match any of these are counted, but their text is never shown.
PRIVATE = re.compile(
    r"password|passwd|secret|api[_-]?key|token|"
    r"[\w.+-]+@[\w-]+\.\w+|\+?\d[\d\s-]{7,}\d|9{0,1}X{6,}",
    re.I,
)

# Names and places to keep off the site, stored as hashes so they cannot be read here.
# To add one: python -c "import hashlib; print(hashlib.sha1(b'the word in lower case').hexdigest()[:12])"
PRIVATE_WORDS = {"57ae503f6986", "5b959c208016", "958fa78ed7d8", "d5115cbc657c", "34be96d512a3", "e5bed78df35c", "f3ce5040caf4"}

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_TEXT = 76


def git(*args, cwd=None):
    run = subprocess.run(["git", *args], cwd=cwd, capture_output=True)
    if run.returncode:
        sys.exit(f"git {' '.join(args)} failed:\n{run.stderr.decode('utf8', 'replace')}")
    return run.stdout.decode("utf8", "replace")


def clone(job):
    repo, folder = job
    git("clone", "-q", f"https://github.com/{GITHUB_USER}/{repo}.git", str(folder))


def blame(job):
    """Every non-blank line of one file: (line number, commit time, text)."""
    folder, path = job
    out, when, number = [], 0, 0
    for row in git("blame", "--line-porcelain", "HEAD", "--", path, cwd=folder).split("\n"):
        if re.match(r"^[0-9a-f]{40} \d+ \d+", row):
            number = int(row.split()[2])
        elif row.startswith("author-time "):
            when = int(row[12:])
        elif row.startswith("\t"):
            text = row[1:].rstrip("\r")
            if text.strip():
                out.append((number, when, text))
    return out


def is_private(text):
    words = re.findall(r"[a-z-]+|[\u0900-\u097f]+", urllib.parse.unquote(text).lower())       # also Hindi words
    return bool(PRIVATE.search(text)) or any(
        hashlib.sha1(w.encode()).hexdigest()[:12] in PRIVATE_WORDS for w in words
    )


def commit_dots(days, keys):
    """One dot for each commit, stacked by day. Days named in the notes are lit."""
    first, span = days[0], (days[-1] - days[0]).days or 1
    stack, dots = collections.Counter(), []
    for day in days:
        lit = ' class="is-key"' if day.isoformat() in keys and not stack[day] else ""
        dots.append(f'<i{lit} style="--x:{(day - first).days / span:.4f};--n:{stack[day]}"></i>')
        stack[day] += 1
    ends = f"<span>{first.day} {first:%B}</span><span>{days[-1].day} {days[-1]:%B %Y}</span>"
    return f'<div class="log__dots" aria-hidden="true">{"".join(dots)}</div>\n      <p class="log__ends">{ends}</p>'


def pack(values, kind="B"):
    import array

    data = array.array(kind, values)
    if sys.byteorder == "big":
        data.byteswap()
    return base64.b64encode(data.tobytes()).decode()


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp = pathlib.Path(tmp)
        folders = {repo: tmp / repo for repo, _ in PROJECTS}
        with concurrent.futures.ThreadPoolExecutor(6) as pool:
            list(pool.map(clone, folders.items()))

            jobs = []
            for p, (repo, _) in enumerate(PROJECTS):
                for path in git("ls-files", cwd=folders[repo]).splitlines():
                    ext = os.path.splitext(path)[1].lower()
                    if path.startswith(SKIP_FOLDERS.get(repo, ())):
                        continue
                    if ext in LANGUAGES and os.path.basename(path) not in SKIP_FILES:
                        jobs.append((p, LANG_ORDER.index(LANGUAGES[ext]), path))
            results = list(pool.map(blame, [(folders[PROJECTS[p][0]], path) for p, _, path in jobs]))

        commits = []
        for p, (repo, _) in enumerate(PROJECTS):
            for row in git("log", "--reverse", "--format=%at%x09%s", cwd=folders[repo]).splitlines():
                when, subject = row.split("\t", 1)
                commits.append((p, dt.datetime.fromtimestamp(int(when), IST), subject))

    lang, project, hour, indent, length, step, text, files = [], [], [], [], [], [], [], []
    for (p, l, path), rows in zip(jobs, results):
        if not rows:
            continue
        files.append([p, path, len(rows)])
        hide = os.path.basename(path) in HIDE_TEXT_IN
        last = 0
        for number, when, raw in rows:
            flat = raw.expandtabs(4)
            body = flat.strip()
            lang.append(l)
            project.append(p)
            hour.append(dt.datetime.fromtimestamp(when, IST).hour)
            indent.append(min(255, len(flat) - len(flat.lstrip())))
            length.append(min(255, len(body)))
            step.append(min(65535, number - last))
            last = number
            if hide or is_private(body):
                body = ""
            elif len(body) > MAX_TEXT:
                body = body[: MAX_TEXT - 1].rstrip() + "…"
            text.append(body)

    total = len(lang)
    by_lang = collections.Counter(lang)
    by_project = collections.Counter(project)
    commit_hours = collections.Counter(c[1].hour for c in commits)
    busiest = max(commit_hours, key=commit_hours.get)
    lead = [repo for repo, _ in PROJECTS].index(LEAD)
    lead_commits = [c for c in commits if c[0] == lead]

    largest = [p for p, _ in by_project.most_common()]
    discs, named = [[p] for p in range(len(PROJECTS))], [name for _, name in PROJECTS]
    if len(PROJECTS) > MOST_DISCS:
        alone, shared = sorted(largest[: MOST_DISCS - 1]), sorted(largest[MOST_DISCS - 1 :])
        discs = [[p] for p in alone] + [shared]
        named = [PROJECTS[p][1] for p in alone] + [f"{len(shared)} smaller projects"]
    disc_lines = [sum(by_project[p] for p in own) for own in discs]

    data = {
        "total": total,
        "languages": LANG_ORDER,
        "byLanguage": [by_lang[i] for i in range(len(LANG_ORDER))],
        "projects": [name for _, name in PROJECTS],
        "repos": [repo for repo, _ in PROJECTS],
        "lead": lead,
        "game": [repo for repo, _ in PROJECTS].index(GAME),
        "byProject": [by_project[i] for i in range(len(PROJECTS))],
        "discs": discs,
        "commits": len(commits),
        "commitHours": [commit_hours[h] for h in range(24)],
        "files": files,
        "leadCommits": [c[1].strftime("%Y-%m-%d") for c in lead_commits],
        "lang": pack(lang),
        "project": pack(project),
        "hour": pack(hour),
        "indent": pack(indent),
        "length": pack(length),
        "step": pack(step, "H"),
    }
    js = ROOT / "assets" / "js"
    js.mkdir(parents=True, exist_ok=True)
    head = "/* Generated by tools/build_data.py. Run it again to update. */\n"
    (js / "data.js").write_text(head + "window.FIELD_DATA=" + json.dumps(data, separators=(",", ":")) + ";\n", "utf8")
    (js / "lines.js").write_text(
        head + "window.FIELD_LINES=" + json.dumps("\n".join(text), ensure_ascii=False) + ";\n", "utf8"
    )

    web = sum(by_lang[i] for i in range(3))
    stats = {
        "lines": f"{total:,}",
        "commits": str(len(commits)),
        "late-commits": str(commit_hours[busiest]),
        "web-share": f"{round(100 * web / total)}%",
        "lead-lines": f"{by_project[lead]:,}",
        "lead-commits": str(len(lead_commits)),
        **{f"lang-{LANG_ORDER[i].lower()}": f"{by_lang[i]:,}" for i in range(len(LANG_ORDER))},
        **{f"project-{i}": f"{by_project[i]:,}" for i in range(len(PROJECTS))},
    }
    page = ROOT / "index.html"
    if page.exists():
        html = page.read_text("utf8")
        for key, value in stats.items():
            html = re.sub(rf'(data-stat="{re.escape(key)}"[^>]*>)[^<]*(<)', rf"\g<1>{value}\g<2>", html)
        names = "".join(
            f'\n              <li data-index="{d}"><b>{markup.escape(named[d])}</b> <span>{disc_lines[d]:,}</span></li>'
            for d in sorted(range(len(discs)), key=lambda d: -disc_lines[d])
        )
        html = re.sub(r'(<ul class="labels" data-view="project">).*?(\n\s*</ul>)', lambda m: m[1] + names + m[2], html, flags=re.S)
        today = dt.datetime.now(IST).date()
        html = re.sub(
            r'(<time data-stat="date" datetime=")[^"]*(">)[^<]*',
            rf"\g<1>{today.isoformat()}\g<2>{today.day} {today:%B %Y}",
            html,
        )
        keys = set(re.findall(r'<li><time datetime="([\d-]+)"', html))
        dots = commit_dots([c[1].date() for c in lead_commits], keys)
        html = re.sub(r"(<!-- log\b.*?-->\n\s*).*?(\n\s*<!-- /log -->)", lambda m: m[1] + dots + m[2], html, flags=re.S)
        # the tallest column of the chart by hour is named above it
        peak = collections.Counter(hour).most_common(1)[0][0]
        when = {0: "Midnight", 12: "Noon"}.get(peak, f"{peak % 12 or 12}&nbsp;{'am' if peak < 12 else 'pm'}")
        html = re.sub(r'<li data-hour="\d+" class="is-peak"><b>[^<]*</b></li>', f'<li data-hour="{peak}" class="is-peak"><b>{when}</b></li>', html)
        page.write_text(html, "utf8", newline="\n")

    print(f"{total:,} lines in {len(files)} files, {len(commits)} commits, busiest hour {busiest}:00")
    for key, value in stats.items():
        print(f"  {key:16} {value}")
    two = sum(n for _, n in by_project.most_common(2))
    late = sum(n for h, n in collections.Counter(hour).items() if h in (23, 0, 1, 2, 3))
    print("\nTwo sentences in index.html are written by hand. Check that they are still true:")
    print(f"  Four lines in five belong to Krishna Fiber and Sangam Unique Collection: now {two / total:.0%}, the two largest are",
          " and ".join(PROJECTS[p][1] for p, _ in by_project.most_common(2)))
    print(f"  Most lines came in between 11 pm and 4 am: now {late / total:.0%}")
    print(f"  ... of my commits in the hour before midnight: the hour with the most commits is now {busiest}:00")


if __name__ == "__main__":
    main()
