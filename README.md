<p align="center"><img src="https://raw.githubusercontent.com/webship/cakephp-steps/2.0.x/assets/logo.svg" alt="CakePHP logo" width="160"></p>

# cakephp-steps

[![Test](https://github.com/webship/cakephp-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/cakephp-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/cakephp-steps) · [GitHub](https://github.com/webship/cakephp-steps) · [Issues](https://github.com/webship/cakephp-steps/issues) · [Changelog](https://github.com/webship/cakephp-steps/blob/2.0.x/CHANGELOG.md) · [Docs](https://webship.co/docs/webship-js/2.0.x/cakephp-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing CakePHP 5 apps with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what every app made from the official skeleton shares:

- **logging in and out** with the Authentication plugin's login form: an account of the users registry by its handle,
  the page a visitor is sent back to after logging in, a wrong password refused, logging out;
- **the flash messages** (success, error, warning, info), closing one, and nothing shown;
- **the forms the code generator makes**: the error of a field the app refused, a field with no error, an empty
  required field the browser refuses, the address an account's field holds, and a form sent with a forged token;
- **the lists the code generator makes**: the page counter ("Page 1 of 2, showing 20 record(s) out of 25 total"),
  the page links, the sort links of the column headers both ways, and the fields of one record's page;
- **the pages of the framework**: an error page by its status, a live app that shows no debug information, a login
  form another site sends, and the welcome page of a new app with its checks of the installation;
- **the debug toolbar** of an app in development: on the page or not, a panel opened by its name, and what it shows.

The rest is webship-js's own: rows of a table (`I click "Edit" in the "Sample article 03" row`), the order of a column
(`the table "table" should be sorted by "Title" in "descending" order`), the confirm dialog of a delete link
(`I will accept the next dialog`, `the last dialog message should contain "..."`), browser checks off
(`browser validation for the form "main form" is disabled`) and the status of a page
(`the response status code should be 404`). The features of this repository use them.

Every step waits on the page itself: the form's next page, the counter of a list, the panel's content. No step waits
on the clock. No step phrase names the platform.

CI builds the CMS tutorial of the framework's book in a [DDEV](https://ddev.com) project on the runner (the skeleton,
the tables of articles, tags and users, their screens made by the code generator, the Authentication plugin, two
accounts and 25 articles), runs the whole suite against it twice on every push and pull request, checks after each run
that the site holds what it held before, runs the assertions that must fail, then switches the app to development and
runs the scenarios of the debug page, the debug toolbar and the welcome page; see [The test app](#the-test-app) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "administrator" user` | Logs in as an account of the users registry, by its handle. The first time in a run through the login form, then its session is put back |
| `When I log in as "user" with the login form` | Opens the login form as a visitor (or uses the one on screen, so the page it sends back to is kept), fills it in and sends it; fails when the app refuses the login |
| `When I log in with the email "user@example.com" and the password "wrong-password"` | The login form, with an address and a password as typed: for scenarios about a refused login |
| `When I log out` | Opens the address that ends the session (`/users/logout`); waits for the login form |
| `Then I should be logged in` / `should not be logged in` | The login page sends the browser on (somebody is logged in) or shows its form |
| `Then I should see the login form` / `should not see` | The form of the login page, with its address and password fields |
| `Then the login form should send me back to "/articles/add"` | The page the app sent a visitor to the login form from (its `redirect` parameter) |

```gherkin
Scenario: A visitor is sent to the login form, and back to the page after logging in
  Given I am an anonymous user
  When I go to "/articles/add"
  Then I should see the login form
  And the login form should send me back to "/articles/add"
  When I log in as "administrator" with the login form
  Then I should be on "/articles/add"
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The app, its
PHP and its database run in DDEV's containers.

**1. The app.** Either way makes the same app: the CMS tutorial with its two accounts, `administrator@example.com`
and `user@example.com`, both with the password `dD.123123ddd`, 2 tags and 25 articles, and the one page the test app
adds (an error nothing catches), in production (see [The test app](#the-test-app)).

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/cakephp-steps.git
SITE_DIR="$PWD/cakephp-site" cakephp-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://cakephpsteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its CakePHP
plugin builds the same app in a sites folder and wires this pack into the testing setup of the app:

```bash
bash core/scripts/plugins.sh --require cakephp --with-needs
bash core/scripts/plugins.sh --activate cakephp --with-needs
bash core/scripts/plugins.sh --install cakephp
bash test/cmd-cakephp-project.sh cakephpsite --install --cms --add-users --sample-data --test-pages --production
bash test/cmd-tools-testing.sh cakephpsite --run
```

That app answers at `https://cakephpsite.ddev.site`. `--cms` makes the tutorial's tables, screens and login,
`--add-users` the two accounts, `--sample-data` the tags and articles, `--test-pages` the page that raises an error,
and `--production` turns debug off.

**2. A test project.**

```bash
mkdir app-tests && cd app-tests
npm init -y
npm install --save-dev webship-js @webship-js/cakephp-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/cakephp-steps/tests/step-definitions/**/*.js',
],
// The scenarios that need the app in development run with CUCUMBER_TAGS=@development.
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail and not @development',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://cakephpsteps.ddev.site',
  // The login page and the address that ends a session.
  loginPath: '/users/login',
  logoutPath: '/users/logout',
  users: {
    // The accounts of the test app (step 1).
    administrator: { email: 'administrator@example.com', password: 'dD.123123ddd' },
    user: { email: 'user@example.com', password: 'dD.123123ddd' },
  },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/cakephp-steps/tests/features/`) into `tests/features/`, or write one:

```gherkin
Feature: The list of articles
  Scenario: Its pages
    Given I am on "/articles"
    Then the list should show page 1 of 2
    When I go to the next page of the list
    Then the list should show page 2 of 2
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://cakephpsteps.ddev.site npx cucumber-js
LAUNCH_URL=https://cakephpsite.ddev.site npx cucumber-js       # the Workspace's app
npx cucumber-js tests/features/records.feature                  # one feature
CUCUMBER_TAGS=@lists npx cucumber-js                            # one tag
```

The scenarios tagged `@development` need the app with debug on:

```bash
SET_ENVIRONMENT=1 ENVIRONMENT=development SITE_DIR="$PWD/cakephp-site" cakephp-steps/.github/scripts/build-ddev-site.sh
CUCUMBER_TAGS=@development npx cucumber-js
SET_ENVIRONMENT=1 SITE_DIR="$PWD/cakephp-site" cakephp-steps/.github/scripts/build-ddev-site.sh   # back to production
```

## Install

```bash
npm install --save-dev webship-js @webship-js/cakephp-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-cakephp`](https://webship.co/docs/webship-workspace/1.0.x/plugins/cakephp) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-cakephp#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Messages and forms

| Step | What it does |
| --- | --- |
| `Then I should see the success message "The article has been saved."` / `should not see` | A flash message of a kind (`error`, `success`, `warning`, `info`) |
| `Then I should not see any error message` | No message of that kind is on the page |
| `When I close the message "The article could not be saved. Please, try again."` | Clicks the message, which closes it |
| `Then the "Slug" field should have the error "The provided value is invalid"` / `should not have` | The error the app wrote under a field, by the field's label |
| `Then the "Title" field should have no error` | No error under the field |
| `Then the "Title" field should block submission as required` | The browser refuses the form for this empty required field; nothing was sent |
| `Then the "Email" field should hold the email address of "user"` | The field holds the address of an account of the users registry |
| `When I press "Submit" with a forged token` | Replaces the form's security token with one the app never issued, then presses the button |

### Lists and records

| Step | What it does |
| --- | --- |
| `Then the list should show page 1 of 2` | The page counter under the list |
| `Then the list should count 25 records` | The total of the counter ("out of 25 total") |
| `When I go to the next page of the list` | The `next`, `previous`, `first` or `last` link; waits for the page |
| `When I go to page 2 of the list` | A page link by its number |
| `When I sort the list by "Title" in descending order` | The column header's sort link, clicked until the order is the one asked for (ascending without `in … order`) |
| `Then the "Title" column should be marked as sorted in descending order` | The column header the list is sorted by, and its order |
| `Then the record should show "Published" as "Yes"` | A field of one record's page, by its name |

### Pages of the framework

| Step | What it does |
| --- | --- |
| `Then I should see the 404 error page` / `should not see` | The status the browser received, and the page says so (its code, or the words of the framework's error page) |
| `Then the page should not show debug information` / `should show` | No exception class, stack trace, source file and line, or paths of the app |
| `When a page of another site sends the login form of "user" to "/users/login"` | A form on a page of another site posts the account's address and password with a token the app never issued |
| `Then I should see the welcome page` / `should not see` | The welcome page of a new app (debug on): "Welcome to" and its checks |
| `Then the welcome page should report no problems` | None of its visible checks is marked as a problem |

### The debug toolbar

| Step | What it does |
| --- | --- |
| `Then I should see the debug toolbar` / `should not see` | The toolbar's frame on the page (debug on), or no trace of it |
| `When I open the "Sql Log" panel of the debug toolbar` | The toolbar's icon, then the panel by its name; waits for its content |
| `Then the "Sql Log" panel of the debug toolbar should show "Total Queries"` / `should not show` | A text of the open panel |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one. The app of the
  tutorial has no roles: `administrator` owns the sample articles, `user` owns none. The form that adds an account is
  only tested for what it refuses.
- **What a scenario adds, it removes**: [`records.feature`](tests/features/records.feature) adds an article, changes
  it and deletes it through the app, and CI checks after each run that the tables hold what they held before.
- **A live app runs in production.** The default run expects debug off: the plain error pages and no debug toolbar.
  The scenarios of the debug page, the toolbar and the welcome page carry `@development` and run in a lane of their
  own, with the app switched to development.
- **An error page logs a browser error** ("Failed to load resource"): the scenarios that open one carry `@js-off`.

## What the framework does that a suite meets

- A visitor sent to the login form gets no message, only the `redirect` parameter in the address; the login form
  sends the browser back there after logging in.
- A wrong password and an unknown address get the same answer, "Invalid username or password".
- Logging out is a plain link (`/users/logout`) with no message.
- A delete link is a small form the link posts, after a confirm dialog ("Are you sure you want to delete # 3?").
- The forms the code generator makes mark required fields, so the browser refuses an empty one before the app sees it.
  With the browser's checks off, the app's own error shows under the field.
- Every form carries a security token; a form without the right one is refused with 403 and its contents are not
  saved.
- In production, `/` of a new app answers 404: the welcome page shows only while debug is on.

## Users and roles

The accounts this suite signs in as, each with a real role of CakePHP (the build makes them with its own tools).

| User | Role in CakePHP | What they can do |
| --- | --- | --- |
| `administrator` | (no roles) | Owns sample articles |
| `user` | (no roles) | Owns nothing |

Roles as CakePHP documents them: https://book.cakephp.org/5/en/tutorials-and-examples/cms/authentication.html

## Test users

| Handle | E-mail address | Used for |
| --- | --- | --- |
| `administrator` | `administrator@example.com` | owns the 25 sample articles; adds, changes and deletes an article |
| `user` | `user@example.com` | logging in and out, and a refused login |

## The test app

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes it in a DDEV project (`cakephp`,
PHP 8.4, MariaDB), in the order of the framework book's CMS tutorial:

1. the official app skeleton `cakephp/app` at its current release, with Composer in the web container;
2. the tutorial's tables (users, articles, tags and their links), from the migration in
   [`site/config/Migrations/`](site/config/Migrations);
3. the models, controllers and templates of the three tables, made with the code generator (`bake all`);
4. the Authentication plugin with the tutorial's login page, middleware, service and logout
   ([`site/apply-tutorial.php`](site/apply-tutorial.php), [`site/templates/Users/login.php`](site/templates/Users/login.php));
5. one page the test app adds: `/test-fixtures/server-error` raises an error nothing catches
   ([`site/src/Controller/TestFixturesController.php`](site/src/Controller/TestFixturesController.php));
6. the two accounts, the tags "News" and "Tips" and 25 articles "Sample article 01" … "25" (the odd ones published),
   written through the app's own tables, so the passwords are hashed the way the app hashes them;
7. the app set to production (`DEBUG=false` in `config/.env`).

`COUNTS_ONLY=1` prints what the app holds (the rows of each table, the published articles and a checksum of the
content); CI compares it before and after each run. `SET_ENVIRONMENT=1 ENVIRONMENT=development` switches the app to
development, and `ACCOUNTS_ONLY=1` gives the accounts back their address and password.

## The assertions that must fail

[`tests/must-fail/`](tests/must-fail) asserts what the app is not (a page it does not show, a message it did not
give, an error a field does not have, a page of the list it is not on …). `npm run test:must-fail` runs them and checks
that each one fails at its last step with the message its description announces and a hint, so a step that would pass
anywhere is caught. The ones tagged `@development` run with the app in development:
`MUST_FAIL_TAGS="@must-fail and @development" npm run test:must-fail`.

## Logo

The logo is the CakePHP icon of [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand
colour the set lists (`#D33C43`).

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE). The pack only tests the framework: it holds none of its code.
