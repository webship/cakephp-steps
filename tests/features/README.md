# Features

The suite of the pack, run against the test app that [`.github/scripts/build-ddev-site.sh`](../../.github/scripts/build-ddev-site.sh)
builds. Each feature carries a tag of its own, so `CUCUMBER_TAGS=@lists npx cucumber-js` runs one lane.

| Feature | Tag | What it covers |
| --- | --- | --- |
| [`session.feature`](session.feature) | `@session` | the login form, the page a visitor is sent back to, a refused login, logging out |
| [`lists.feature`](lists.feature) | `@lists` | the page counter and links, sorting both ways, the page of one record |
| [`records.feature`](records.feature) | `@records` | an article added, changed and deleted; a delete not confirmed; the refusals of the form |
| [`accounts.feature`](accounts.feature) | `@accounts` | the form that adds an account refuses a taken address and an empty one |
| [`forgery.feature`](forgery.feature) | `@forgery` | a form with a forged token, and a login form from another site, refused with 403 |
| [`framework-pages.feature`](framework-pages.feature) | `@framework-pages` | the 404 and 500 pages of a live app, no debug information, no debug toolbar |
| [`development.feature`](development.feature) | `@development` | the debug page, the debug toolbar and the welcome page (the app in development) |

Scenarios tagged `@critical` are the ones to keep when time is short: `CUCUMBER_TAGS=@critical npx cucumber-js`.

What a scenario adds, it deletes; the suite leaves the app as it found it. The assertions that must fail are in
[`../must-fail/`](../must-fail).
