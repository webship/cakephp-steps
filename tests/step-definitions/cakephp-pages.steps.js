'use strict';

// The pages the framework itself answers with: the error pages by their
// status, the check that a live app shows no debug information, a form a page
// of another site sends to the app, and the welcome page of a new app with its
// checks of the installation.
//
// The status a step reads is the one the browser received for the page on
// screen (webship-js records it for every navigation), so it follows the
// session and the forms the scenario sent; webship-js's own "the response
// status code should be ..." reads the same.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  siteUrl,
  currentPath,
  settle,
  resolveUser,
  pageSummary,
} = require('./cakephp-helpers');

// The words an error page of the framework prints for its code, in its
// production views (the main heading, or the text under it).
const STATUS_WORDS = {
  400: /bad request/i,
  403: /forbidden|not allowed|csrf|token/i,
  404: /not found/i,
  405: /method not allowed/i,
  500: /internal error|server error/i,
};

/**
 * Assert that the browser shows the error page of a status: the page answered
 * with that status, and it says so: the code in its title or main heading, or
 * the words the framework's own error page uses for it ("Not Found" for 404,
 * "An Internal Error Has Occurred." for 500, the refused token for 403). An
 * app with error pages of its own passes as long as they print the code.
 *
 * Example #1: Then I should see the 404 error page
 * Example #2: Then I should see the 500 error page
 * Example #3: And I should see the 403 error page
 * Example #4: Then we should see the 404 error page
 * Example #5: Then I should not see the 404 error page
 */
Then(/^(I |we )*should( not)* see the (\d{3}) error page$/, async function (pronounCase, notCase, code) {
  const wanted = Number(code);
  const words = STATUS_WORDS[wanted];
  const shows = (s) => s.status === wanted && (s.title.includes(code) || s.heading.includes(code) || (!!words && (words.test(s.title) || words.test(s.heading))));
  const summary = await pageSummary(this);
  if (notCase ? !shows(summary) : shows(summary)) return;
  const what = `HTTP ${summary.status === null ? '(status unknown)' : summary.status}, "${summary.title}"${summary.heading ? `, heading "${summary.heading}"` : ''}`;
  if (notCase) {
    throw friendly({ message: `Expected not to see the ${code} error page, but the browser shows it (${what}) at ${currentPath(this)}.`, hint: 'The step reads the status the browser received for the page on screen.' });
  }
  throw friendly({
    message: `Expected the ${code} error page, but the browser shows ${what} at ${currentPath(this)}: "${summary.text.slice(0, 160)}".`,
    hint: summary.status === wanted
      ? `The status is right, but the page does not say ${code} in its title or main heading, nor the words of the framework's own error page for it.`
      : 'The step reads the status the browser received for the page on screen (the one the last navigation, link or form brought).',
  });
});

/** The signs of a debug page the page shows: what a live app must never print. */
async function debugSigns(world) {
  return world.page.evaluate(() => {
    const text = (document.body ? document.body.innerText : '').replace(/\s+/g, ' ');
    const signs = [];
    const exception = text.match(/\b(?:[A-Z][A-Za-z]+\\)*[A-Z][A-Za-z]*(?:Exception|Error)\b(?! Has Occurred)/);
    if (exception && !/^(Error|Internal Error)$/.test(exception[0])) signs.push(`the exception class "${exception[0]}"`);
    if (document.querySelector('.stack-trace, .stack-frames, .stack-frame, #backtrace, ol.trace')) signs.push('a stack trace');
    const file = text.match(/[\w./-]+\.php(?::| at line ?)\d+/);
    if (file) signs.push(`a source file "${file[0]}"`);
    if (/\b(?:APP|CORE|ROOT)\/[\w/]+\.php\b/.test(text)) signs.push('the paths of the app and the framework');
    if (/\b[A-Z][A-Za-z]+\\[A-Z][A-Za-z]+\\[A-Z]/.test(text)) signs.push('class names of the app');
    return signs;
  }).catch(() => []);
}

/**
 * Assert that the page shows no debug information: no exception class, no
 * stack trace, no source file and line, no paths or class names of the app. A
 * live app answers an error with a plain error page; a debug page shows how
 * the app is built to anybody. "should show" asserts the other side: the
 * debug page of an app that runs in development.
 *
 * Example #1: Then the page should not show debug information
 * Example #2: And the page should not show debug information
 * Example #3: Then the page should show debug information
 * Example #4: But the page should not show debug information
 * Example #5: And the page should show debug information
 */
Then(/^the page should( not)* show debug information$/, async function (notCase) {
  const signs = await debugSigns(this);
  if (notCase && signs.length) {
    throw friendly({
      message: `The page shows debug information: ${signs.join(', ')} (${currentPath(this)}).`,
      hint: 'A live app runs with debug off (DEBUG=false in config/.env, or debug false in config/app_local.php): an error then renders the plain error page.',
    });
  }
  if (!notCase && !signs.length) {
    const summary = await pageSummary(this);
    throw friendly({
      message: `Expected the page to show debug information, but it shows none (HTTP ${summary.status}, "${summary.title}").`,
      hint: 'Only an app that runs with debug on shows its debug page for an error.',
    });
  }
});

/**
 * Send the login form of an account to an address of the app from a page of
 * another site, as a forged form on somebody else's page does: the browser
 * posts the address and the password of the account (a handle of the users
 * registry), with a security token the app never issued, and says it comes
 * from another site. An app that protects its forms refuses it; assert that
 * with the next steps (the 403 error page, "I should not be logged in").
 *
 * Example #1: When a page of another site sends the login form of "user" to "/users/login"
 * Example #2: When a page of another site sends the login form of "administrator" to "/users/login"
 * Example #3: And a page of another site sends the login form of "user" to "/users/add"
 * Example #4: When a page of another site sends the login form of "administrator" to "/users/add"
 * Example #5: And a page of another site sends the login form of "user" to "/users/login"
 */
When(/^a page of another site sends the login form of "([^"]*)" to "([^"]*)"$/, async function (handle, path) {
  const user = resolveUser(this, handle);
  const action = siteUrl(this, path);
  const page = this.page;
  const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  await page.goto('about:blank');
  await page.setContent(`<!doctype html><title>Another site</title><form method="post" action="${esc(action)}">`
    + '<input type="hidden" name="_csrfToken" value="a-token-of-another-site"><input type="hidden" name="_token" value="a-token-of-another-site">'
    + `<input type="hidden" name="email" value="${esc(user.email)}">`
    + `<input type="hidden" name="password" value="${esc(user.password)}"><button type="submit">Send</button></form>`);
  try {
    await Promise.all([
      page.waitForNavigation({ timeout: budget(this) }),
      page.locator('button[type="submit"]').click(),
    ]);
  } catch (err) {
    throw friendly({ message: `The form of the other site did not reach ${action}.`, cause: err, hint: 'Check launchUrl in cucumber.js.' });
  }
  await page.waitForLoadState('load', { timeout: budget(this) }).catch(() => {});
  await settle(this);
});

/** What the page shows of the welcome page of a new app. */
async function welcome(world) {
  return world.page.evaluate(() => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
    const h1 = document.querySelector('h1');
    const headings = [...document.querySelectorAll('h2, h3, h4')].map((h) => norm(h.textContent));
    const checks = [...document.querySelectorAll('li.bullet, .bullet')].filter(visible).map((li) => ({ ok: li.classList.contains('success'), problem: li.classList.contains('problem'), text: norm(li.textContent) }));
    return { heading: h1 ? norm(h1.textContent) : '', headings, checks };
  }).catch(() => ({ heading: '', headings: [], checks: [] }));
}

const WELCOME_SECTIONS = ['Environment', 'Filesystem', 'Database'];

/**
 * Assert that the browser shows, or does not show, the welcome page of a new
 * app: its main heading starts with "Welcome to", and it checks the
 * installation under "Environment", "Filesystem" and "Database". A new app
 * shows it at its home address while debug is on; a real app replaces it.
 *
 * Example #1: Then I should see the welcome page
 * Example #2: Then I should not see the welcome page
 * Example #3: And we should see the welcome page
 * Example #4: Then we should not see the welcome page
 * Example #5: But I should see the welcome page
 */
Then(/^(I |we )*should( not)* see the welcome page$/, async function (pronounCase, notCase) {
  const seen = await welcome(this);
  const missing = [];
  if (!/^Welcome to\b/i.test(seen.heading)) missing.push(`a main heading that starts with "Welcome to" (it is "${seen.heading}")`);
  for (const section of WELCOME_SECTIONS) {
    if (!seen.headings.includes(section)) missing.push(`the "${section}" section`);
  }
  if (notCase && !missing.length) {
    throw friendly({ message: `Expected not to see the welcome page, but ${currentPath(this)} shows it ("${seen.heading}").`, hint: 'A new app shows the welcome page at its home address while debug is on, until the app replaces it.' });
  }
  if (!notCase && missing.length) {
    throw friendly({ message: `Expected the welcome page at ${currentPath(this)}, but it lacks ${missing.join(', ')}.`, hint: 'The welcome page is the home page of a new app made from the official skeleton, with debug on: open "/". With debug off it answers 404.' });
  }
});

/**
 * Assert that the checks of the welcome page found nothing wrong with the
 * installation: none of its visible checks is marked as a problem (the PHP
 * version and extensions, the writable folders, the database connection, the
 * address rewriting). The step names each problem it finds.
 *
 * Example #1: Then the welcome page should report no problems
 * Example #2: And the welcome page should report no problems
 * Example #3: Then the welcome page should report no problems
 * Example #4: But the welcome page should report no problems
 * Example #5: And the welcome page should report no problems
 */
Then(/^the welcome page should report no problems$/, async function () {
  const seen = await welcome(this);
  if (!seen.checks.length) {
    throw friendly({ message: `The page shows no checks of the installation (${currentPath(this)}).`, hint: 'Open the welcome page first ("/", with debug on).' });
  }
  const problems = seen.checks.filter((c) => c.problem).map((c) => c.text);
  if (problems.length) {
    throw friendly({ message: `The welcome page reports ${problems.length} problem(s): ${listed(problems)}.`, hint: 'Each problem names what to fix in the installation (a PHP extension, a folder to make writable, the database settings in config/.env or config/app_local.php).' });
  }
});
