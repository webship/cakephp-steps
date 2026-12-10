'use strict';

// The session: logging in by a handle of the users registry or by an address
// and a password, logging out, whether somebody is signed in, the login form,
// and the page the login form sends a visitor back to.
//
// Accounts are configuration, not test data: they are listed in cucumber.js
// (`worldParameters.users`) and created once by the build of the app. A
// feature never creates or deletes users.
//
// Every assertion waits on the page (the assertion is the wait), and every
// failure is a friendly error with a hint instead of a raw Playwright timeout.

const { When, Then, Given } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  siteUrl,
  loginPath,
  logoutPath,
  currentPath,
  pathOf,
  isOnPath,
  afterNavigation,
  open,
  assertPresence,
  resolveUser,
  documentStatus,
  loginForm,
  LOGIN_HINT,
  loginThroughTheForm,
  submitLogin,
  signedIn,
  logInAs,
  forgetSession,
} = require('./cakephp-helpers');

/**
 * Log in as an account of the users registry (`worldParameters.users` in
 * cucumber.js), by its handle. An account that logged in earlier in the run
 * takes its session over; otherwise the step logs in through the login form.
 * The browser ends on the page the app shows after a login (the page a visitor
 * was sent to the login form from, or the app's own landing page).
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given we are a logged in user with the "user" user
 * Example #3: Given I am a logged in user with "user"
 * Example #4: And I am a logged in user with the "administrator" user
 * Example #5: Given we are a logged in user with the "administrator" user
 */
Given(/^(I am |we are )*a logged in user with( the)* "([^"]*)"( user)*$/, { timeout: 120000 }, async function (pronounCase, theCase, handle, userCase) {
  await logInAs(this, handle);
});

/**
 * Log in through the login form as an account of the users registry, as a
 * person does: a new session, never one taken over. For the scenarios that
 * test the form itself; the step fails when the app refuses the login. When
 * the page on screen is the login form, the step logs in there (so the page a
 * visitor was sent to it from stays in its address); else it opens the login
 * page as a visitor.
 *
 * Example #1: When I log in as "user" with the login form
 * Example #2: When we log in as "administrator" with the login form
 * Example #3: And I log in as "administrator" with the login form
 * Example #4: When I log in as "administrator" with the login form
 * Example #5: And we log in as "user" with the login form
 */
When(/^(I |we )*log in as "([^"]*)" with the login form$/, { timeout: 120000 }, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  const outcome = await loginThroughTheForm(this, user);
  if (outcome.error) {
    throw friendly({
      message: `The login form refused "${handle}" (${user.email}): ${outcome.error}`,
      hint: 'Check the address and the password of the account in worldParameters.users, and that the build of the app created the account.',
    });
  }
});

/**
 * Send the login form with an address and a password, as a visitor. The step
 * does not expect the login to succeed: assert the outcome with the next step
 * (the error message of the login page, the page the app sends a signed-in
 * account to).
 *
 * Example #1: When I log in with the email "user@example.com" and the password "wrong-password"
 * Example #2: When we log in with the email "nobody@example.com" and the password "Whatever-123!"
 * Example #3: And I log in with the email "administrator@example.com" and the password "wrong-password"
 * Example #4: When I log in with the email "no-such-account@example.org" and the password "Nothing-at-all-1!"
 * Example #5: When we log in with the email "user@example.com" and the password "not-the-password"
 */
When(/^(I |we )*log in with the email "([^"]*)" and the password "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, email, password) {
  await submitLogin(this, { email, password });
});

/**
 * Log out as a person does: the "Log out" (or "Logout", "Sign out") link or
 * button of the page; on a page that offers none, the logout address of the
 * app (`worldParameters.logoutPath`, /users/logout). The session ends on the
 * server, so no later scenario takes it over.
 *
 * Example #1: When I log out
 * Example #2: When we log out
 * Example #3: And I log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(I |we )*log out$/, async function (pronounCase) {
  const page = this.page;
  forgetSession(this);
  const names = /^\s*(log ?out|sign ?out)\s*$/i;
  const control = page.getByRole('link', { name: names }).or(page.getByRole('button', { name: names })).filter({ visible: true });
  if (await control.count()) {
    await afterNavigation(this, () => control.first().click());
  } else {
    await open(this, siteUrl(this, logoutPath(this)));
  }
  if (await loginForm(this).isVisible().catch(() => false)) return;
  throw friendly({
    message: `Logging out stopped at ${this.page.url()} (HTTP ${await documentStatus(this)}), not on the login form.`,
    hint: 'The app ends a session at its logout address (worldParameters.logoutPath, /users/logout) and sends the browser on to the login page.',
  });
});

/**
 * Assert that somebody is, or nobody is, logged in. The step opens the login
 * page (`loginPath`, /users/login): the app sends a signed-in account away
 * from it, and shows its form to a visitor.
 *
 * Example #1: Then I should be logged in
 * Example #2: Then I should not be logged in
 * Example #3: Then we should be logged in
 * Example #4: And we should not be logged in
 * Example #5: But I should not be logged in
 */
Then(/^(I |we )*should( not)* be logged in$/, async function (pronounCase, notCase) {
  const yes = await signedIn(this);
  if (notCase && yes) {
    throw friendly({ message: `Expected nobody to be logged in, but the login page sent the browser on to ${currentPath(this)}: somebody is signed in.`, hint: 'Log out first (I log out), or start from a new visitor (I am an anonymous user).' });
  }
  if (!notCase && !yes) {
    throw friendly({ message: `Expected to be logged in, but ${loginPath(this)} shows the login form: nobody is signed in.`, hint: 'Log in first (I am a logged in user with the "..." user).' });
  }
});

/**
 * Assert that the page shows, or does not show, the login form (an address
 * field, a password field and a button), for instance after a page that needs
 * a session sent a visitor to it.
 *
 * Example #1: Then I should see the login form
 * Example #2: Then I should not see the login form
 * Example #3: And we should see the login form
 * Example #4: Then we should not see the login form
 * Example #5: But I should see the login form
 */
Then(/^(I |we )*should( not)* see the login form$/, async function (pronounCase, notCase) {
  await assertPresence(loginForm(this), notCase, {
    label: 'the login form',
    hint: LOGIN_HINT,
    timeout: budget(this),
    found: async () => `The page is ${this.page.url()} ("${clean(await this.page.title())}").`,
  });
  if (!notCase && !isOnPath(this, loginPath(this))) {
    throw friendly({ message: `A login form is on the page, but the page is ${currentPath(this)}, not ${loginPath(this)}.`, hint: 'Check worldParameters.loginPath in cucumber.js.' });
  }
});

/**
 * Assert the page the login form on screen sends the browser back to once
 * the visitor has logged in: a page that needs a session sends a visitor to
 * the login form with its own address in the `redirect` parameter
 * (/users/login?redirect=%2Farticles%2Fadd).
 *
 * Example #1: Then the login form should send me back to "/articles/add"
 * Example #2: Then the login form should send us back to "/tags"
 * Example #3: And the login form should send me back to "/users"
 * Example #4: Then the login form should send me back to "/articles/edit/1"
 * Example #5: And the login form should send us back to "/articles/add"
 */
Then(/^the login form should send (me|us) back to "([^"]*)"$/, async function (whoCase, path) {
  if (!isOnPath(this, loginPath(this))) {
    throw friendly({ message: `Expected the login form, but the page is ${currentPath(this)}.`, hint: 'A page that needs a session sends a visitor to the login form; open such a page as a visitor first.' });
  }
  const back = new URL(this.page.url()).searchParams.get('redirect');
  if (back === null) {
    throw friendly({ message: `The login form at ${this.page.url()} names no page to go back to (no "redirect" parameter).`, hint: 'The app adds it when a page that needs a session sends a visitor here; the login page opened by itself has none.' });
  }
  if (pathOf(back) !== pathOf(path)) {
    throw friendly({ message: `Expected the login form to send the browser back to "${path}", but it names "${back}".`, hint: 'The parameter holds the address of the page that sent the visitor to the login form.' });
  }
});
