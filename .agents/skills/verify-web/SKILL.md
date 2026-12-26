---
name: verify-web
description: Verify a change to apps/web in the running application by driving real user flows at desktop and mobile widths and capturing evidence. Use after changing anything visible in the Web app, before opening its pull request, or when asked to check, test, or demonstrate the Web app.
---

# Verify the Web app

Prove the changed behavior in a running instance. Tests and a successful build
do not replace this check.

## Doctor

Pick the instance that contains the change:

- **Uncommitted or unmerged change:** the local app at `http://localhost`.
  Always enter through Traefik; the dev server's own port breaks sign-in.
- **Merged change:** `https://dev.lootlog.pl`, after the dev deployment of the
  merge commit has finished.
- **Never production.**

Confirm that the instance answers and serves the Web app:

```bash
curl -s -m 8 -w '\n%{http_code}\n' http://localhost/@me | grep -E 'id="root"|^[0-9]{3}$'
```

Expect `id="root"` and `200`. A `502` means Traefik runs without the Web app
behind it. For the local app, also confirm which checkout serves port 3000:

```bash
lsof -a -p "$(lsof -nP -iTCP:3000 -sTCP:LISTEN -t | head -1)" -d cwd -Fn
```

The path must belong to the checkout that holds the change. If the instance is
down or serves another checkout, do not start or stop anything: report the
change as not verified in the browser and name what is missing.

Open `/@me` in a browser that is already signed in. A redirect to `/signin`
means there is no session: ask the user to sign in, and never handle their
credentials.

## Drive

1. Write down the expected result of the change before opening the page.
2. Open the changed page, perform the changed action, and compare the outcome
   with that expectation.
3. Run every flow from the feature map that shares a component, query, or route
   with the change.
4. Repeat at 1440 px and 390 px wide. When the browser cannot resize, load the
   page in a same-origin `iframe` 390 px wide.
5. For a visual change, open the reference page named in `AGENTS.md` and compare
   computed size, spacing, colors, and alignment.
6. Exercise the states the change can reach: loading, empty, no results, error,
   and keyboard focus.

On every page check that:

- there is one `h1` and `document.title` names the page;
- no unexpected `[role="alert"]` or route error is visible;
- `document.documentElement.scrollWidth` does not exceed `window.innerWidth`;
- the console and the network log show no new errors.

Drive only read-only actions by default. Creating, editing, or deleting a
record is allowed when the change needs it, only on the local app or dev, and
only on a record created by this run. Never trigger a Discord notification.

## Feature map

Take `<org>` from a sidebar link whose path is a Discord server identifier.

| Flow | Path | Action | Observable success |
| --- | --- | --- | --- |
| Loot list | `/<org>` | Open the page, switch between `Widok listy` and `Widok siatki` | `h1` is `Lista łupów`; both views show the same loots; restore the original view |
| Timers | `/<org>/timers` | Type in `Filtruj timery…`, then clear it | `h1` is `Timery`; the list narrows and returns, or the empty state offers `Dodaj timer` |
| Activity log | `/<org>/activity-logs` | Type `zzzz-verify` in `Szukaj postaci…`, then press `Wyczyść filtry` | The URL gains `?name=zzzz-verify`, `Brak pasujących aktywności` appears, and clearing restores the URL and the rows |
| Battle panel | `/@me/battle-panel` | Open a battle from the table | `h1` is `Walki`; the battle opens at `/@me/battle-panel/battles/<id>` |
| Sign-in | `/signin` in a signed-out browser | Open the page without signing in | The Discord sign-in button is visible and enabled |

The activity log is the reference for filter bars and results. Its results are
a table from 80rem (`RESULTS_TABLE_MEDIA_QUERY`) and `[data-list-tile]` tiles
below it. Labels come from `apps/web/src/i18n/translations`; when one here no
longer matches, update this file in the same change.

## Evidence

Save screenshots outside the repository. Report for each flow:

- the instance and the commit or checkout it serves;
- the path, the width, and the action;
- the expected and the observed result;
- what could not be checked, and why.

Do not include player names, tokens, or Organization identifiers in a commit or
a pull request.

## Cleanup

Clear the filters, restore changed view preferences, delete only the records
this run created, and close only the tabs it opened. Leave development servers
running.
