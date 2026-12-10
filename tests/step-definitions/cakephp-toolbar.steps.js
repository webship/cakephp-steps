'use strict';

// The debug toolbar an app shows in development: whether the page carries it,
// opening one of its panels, and what that panel shows. A live app never
// carries it.
//
// The toolbar is a small frame fixed at the bottom right of the page (its
// address /debug-kit/toolbar/<id>), loaded by a script the app adds to the end
// of every page while debug is on. Its panels are listed by name ("Sql Log",
// "Request", "Routes", ...), each with a short summary after the name.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const { budget, clean, listed, currentPath } = require('./cakephp-helpers');

const TOOLBAR = 'iframe[src*="/debug-kit/toolbar/"]';
const TOOLBAR_HINT = 'The app adds the debug toolbar while debug is on (DEBUG=true in config/.env), the debug toolbar plugin is loaded and the site\'s domain is one it trusts (DEBUG_KIT_SAFE_TLD, or a local name).';

/** The frame of the toolbar on the page. */
function toolbarFrame(world) {
  return world.page.frameLocator(TOOLBAR).first();
}

/**
 * Assert that the page carries, or does not carry, the debug toolbar. The
 * toolbar loads a moment after the page, so the step waits for it.
 *
 * Example #1: Then I should see the debug toolbar
 * Example #2: Then I should not see the debug toolbar
 * Example #3: And we should see the debug toolbar
 * Example #4: But I should not see the debug toolbar
 * Example #5: And we should not see the debug toolbar
 */
Then(/^(I |we )*should( not)* see the debug toolbar$/, async function (pronounCase, notCase) {
  const frame = this.page.locator(TOOLBAR);
  if (notCase) {
    const loader = await this.page.locator('script#__debug_kit_script, script[src*="debug_kit"]').count();
    if ((await frame.count()) || loader) {
      throw friendly({ message: `Expected no debug toolbar, but the page carries it (${currentPath(this)}).`, hint: 'A live app runs with debug off (DEBUG=false in config/.env): the pages then carry no debug toolbar.' });
    }
    return;
  }
  try {
    await frame.first().waitFor({ state: 'visible', timeout: budget(this) });
  } catch {
    throw friendly({ message: `Expected the debug toolbar, but the page has none (${currentPath(this)}).`, hint: TOOLBAR_HINT });
  }
});

/** The names of the panels of the toolbar, as it lists them. */
async function panelNames(world) {
  return toolbarFrame(world).locator('li.c-panel, li.panel').allInnerTexts().then((names) => names.map(clean)).catch(() => []);
}

/**
 * Open a panel of the debug toolbar by its name, as a person does: a click on
 * the toolbar's icon shows the list of panels, a click on the name opens the
 * panel above the page. The step waits for the panel's content.
 *
 * Example #1: When I open the "Sql Log" panel of the debug toolbar
 * Example #2: When we open the "Request" panel of the debug toolbar
 * Example #3: And I open the "Routes" panel of the debug toolbar
 * Example #4: When I open the "Environment" panel of the debug toolbar
 * Example #5: And we open the "Timer" panel of the debug toolbar
 */
When(/^(I |we )*open the "([^"]*)" panel of the debug toolbar$/, async function (pronounCase, name) {
  if (!(await this.page.locator(TOOLBAR).count())) {
    throw friendly({ message: `The page has no debug toolbar to open the "${name}" panel of (${currentPath(this)}).`, hint: TOOLBAR_HINT });
  }
  const frame = toolbarFrame(this);
  const panel = frame.locator('li.c-panel, li.panel').filter({ hasText: new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') }).first();
  if (!(await panel.isVisible().catch(() => false))) {
    await frame.locator('#panel-button, img[alt="Debug Kit"], .c-toolbar__logo').first().click({ timeout: budget(this) }).catch(() => {});
  }
  try {
    await panel.waitFor({ state: 'visible', timeout: budget(this) });
  } catch {
    throw friendly({ message: `The debug toolbar has no "${name}" panel. Its panels: ${listed(await panelNames(this))}.`, hint: 'Name the panel as the toolbar lists it ("Sql Log", "Request", "Routes").' });
  }
  await panel.click();
  try {
    await frame.locator('.c-panel-content-container.is-active, #panel-content-container.is-active').first().waitFor({ state: 'visible', timeout: budget(this) });
    await frame.locator('.c-panel-content-container.is-active .c-panel-content-container__content, #panel-content-container.is-active').filter({ hasText: /\S/ }).first().waitFor({ timeout: budget(this) });
  } catch {
    throw friendly({ message: `The "${name}" panel of the debug toolbar did not open.`, hint: 'The panel loads its content from the app when it is opened; check the app\'s log if it stays empty.' });
  }
});

/**
 * Assert what the open panel of the debug toolbar shows, or does not show: a
 * text of its content ("Total Queries", the name of a route, a request
 * header).
 *
 * Example #1: Then the "Sql Log" panel of the debug toolbar should show "Total Queries"
 * Example #2: Then the "Request" panel of the debug toolbar should show "Route path"
 * Example #3: And the "Sql Log" panel of the debug toolbar should not show "No active database connections"
 * Example #4: Then the "Routes" panel of the debug toolbar should show "Articles::index"
 * Example #5: And the "Environment" panel of the debug toolbar should show "PHP Environment"
 */
Then(/^the "([^"]*)" panel of the debug toolbar should( not)* show "([^"]*)"$/, async function (name, notCase, text) {
  const content = toolbarFrame(this).locator('.c-panel-content-container.is-active, #panel-content-container.is-active').first();
  if (!(await content.isVisible().catch(() => false))) {
    throw friendly({ message: `No panel of the debug toolbar is open to read "${name}" from.`, hint: `Open it first: I open the "${name}" panel of the debug toolbar.` });
  }
  const read = async () => clean(await content.innerText().catch(() => ''));
  let body = await read();
  if (!body.toLowerCase().startsWith(name.toLowerCase())) {
    throw friendly({ message: `The open panel of the debug toolbar is not "${name}": it starts with "${body.slice(0, 60)}".`, hint: `Open it first: I open the "${name}" panel of the debug toolbar.` });
  }
  const deadline = Date.now() + budget(this);
  while (!notCase && !body.includes(clean(text)) && Date.now() < deadline) {
    await this.page.waitForTimeout(200);
    body = await read();
  }
  const has = body.includes(clean(text));
  if (notCase && has) {
    throw friendly({ message: `Expected the "${name}" panel of the debug toolbar not to show "${text}", but it does.`, hint: 'The panel shows what the app did for the page under it.' });
  }
  if (!notCase && !has) {
    throw friendly({ message: `Expected the "${name}" panel of the debug toolbar to show "${text}", but it shows: "${body.slice(0, 200)}".`, hint: 'The panel shows what the app did for the page under it.' });
  }
});
