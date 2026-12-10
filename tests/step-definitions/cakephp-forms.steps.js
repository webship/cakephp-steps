'use strict';

// Forms and messages as a person reads them: the flash messages a page shows
// after a form or a redirect (errors, successes, warnings, information),
// closing one, the error the app writes under a field it refused, a field the
// browser refuses as empty before anything is sent, an address field that
// keeps what was typed, and a form sent with a security token the app never
// issued.
//
// The text, the clicks and the plain filling of fields are webship-js's own
// steps (I fill in, I press, I select, I check, I should see), and so is
// turning the browser's own checks off ("browser validation for the form ...
// is disabled"): this file adds only what the app decides.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  eventually,
  resolveUser,
  findField,
  pageMessages,
  afterNavigation,
} = require('./cakephp-helpers');

/** The messages of a kind on the page, as lines. */
async function messagesOf(world, kind) {
  return (await pageMessages(world)).filter((m) => m.kind === kind).map((m) => m.text);
}

/** A line of a message box says the text: it is the text, or holds it. */
function says(lines, text) {
  const wanted = clean(text);
  return lines.some((line) => line === wanted || line.includes(wanted));
}

/**
 * Assert a message the page shows, by its kind: an error ("Invalid username or
 * password"), a success ("The article has been saved."), a warning or an
 * information. A flash message is a box of the page (`div.message`, marked by
 * its kind: `message error`, `message success`); a box that lists several
 * lines holds one message per line. The step waits for the message, so it
 * holds right after the press that sent the form.
 *
 * Example #1: Then I should see the success message "The article has been saved."
 * Example #2: Then I should see the error message "Invalid username or password"
 * Example #3: And we should see the error message "The article could not be saved. Please, try again."
 * Example #4: Then I should not see the error message "Invalid username or password"
 * Example #5: Then I should see the success message "The article has been deleted."
 */
Then(/^(I |we )*should( not)* see the (error|success|warning|info) message "([^"]*)"$/, async function (pronounCase, notCase, kind, text) {
  if (notCase) {
    const lines = await messagesOf(this, kind);
    if (says(lines, text)) {
      throw friendly({ message: `Expected not to see the ${kind} message "${text}", but the page shows it (${this.page.url()}).`, hint: 'The page shows a message after a form it refused or an action it did.' });
    }
    return;
  }
  try {
    await eventually(this, () => messagesOf(this, kind), (lines) => says(lines, text), () => ({ message: 'no match' }), budget(this));
  } catch {
    const all = await pageMessages(this);
    const same = all.filter((m) => m.kind === kind).map((m) => m.text);
    const others = all.filter((m) => m.kind !== kind).map((m) => `${m.kind}: "${m.text}"`);
    throw friendly({
      message: `Expected the ${kind} message "${text}" (${this.page.url()}). ${same.length ? `The ${kind} messages: ${listed(same)}.` : `The page shows no ${kind} message.`}${others.length ? ` Other messages: ${others.join(', ')}.` : ''}`,
      hint: 'A message is a flash message box of the page (div.message); its kind comes from its class ("message error" holds an error, "message success" a success).',
    });
  }
});

/**
 * Assert that the page shows no message of a kind at all: no error after a
 * form the app took, no success after one it refused.
 *
 * Example #1: Then I should not see any error message
 * Example #2: And I should not see any success message
 * Example #3: Then we should not see any error messages
 * Example #4: But I should not see any warning message
 * Example #5: And we should not see any info messages
 */
Then(/^(I |we )*should not see any (error|success|warning|info) messages?$/, async function (pronounCase, kind) {
  const lines = await messagesOf(this, kind);
  if (lines.length) {
    throw friendly({ message: `Expected no ${kind} message, but the page shows: ${listed(lines)} (${this.page.url()}).`, hint: 'The page shows a message after a form it refused or an action it did.' });
  }
});

/**
 * Close a flash message as a person does: a click on it hides it. Assert next
 * that it is gone ("I should not see the ... message").
 *
 * Example #1: When I close the message "The article has been saved."
 * Example #2: When we close the message "Invalid username or password"
 * Example #3: And I close the message "The article has been deleted."
 * Example #4: When I close the message "The article could not be saved. Please, try again."
 * Example #5: And we close the message "The tag has been saved."
 */
When(/^(I |we )*close the message "([^"]*)"$/, async function (pronounCase, text) {
  const box = this.page.locator('div.message').filter({ hasText: clean(text) }).filter({ visible: true });
  if (!(await box.count())) {
    const shown = (await pageMessages(this)).map((m) => m.text);
    throw friendly({ message: `No message "${text}" is on the page to close. The messages: ${listed(shown)}.`, hint: 'A flash message is a box of the page (div.message) that a click hides.' });
  }
  await box.first().click();
  await box.first().waitFor({ state: 'hidden', timeout: budget(this) }).catch(() => {});
});

/** What the app or the browser says about a field: its error line under it, and the browser's own refusal. */
async function fieldErrors(world, control) {
  return control.evaluate((el) => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const lines = [];
    for (const id of (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)) {
      const node = document.getElementById(id);
      if (node && /error/i.test(node.className + ' ' + id)) lines.push(norm(node.textContent));
    }
    const wrapper = el.closest('.input, .form-group, .field');
    if (wrapper) {
      for (const node of wrapper.querySelectorAll('.error-message, .invalid-feedback')) {
        const text = norm(node.textContent);
        if (text && !lines.includes(text)) lines.push(text);
      }
    }
    return { lines, invalid: el.getAttribute('aria-invalid') === 'true' || el.classList.contains('form-error') };
  });
}

/**
 * Assert the error the app wrote under a field of a form it refused: the line
 * the field points to (`aria-describedby`, the `error-message` box under it),
 * for instance "This field cannot be left empty" or "The provided value is
 * invalid" (a taken value). The field is found by its label as a person reads
 * it. "should not have" asserts that the field does not carry that error.
 *
 * Example #1: Then the "Title" field should have the error "This field cannot be left empty"
 * Example #2: Then the "Slug" field should have the error "The provided value is invalid"
 * Example #3: And the "Email" field should have the error "The provided value is invalid"
 * Example #4: Then the "Title" field should not have the error "The provided value is invalid"
 * Example #5: And the "Password" field should have the error "This field cannot be left empty"
 */
Then(/^the "([^"]*)" field should( not)* have the error "([^"]*)"$/, async function (field, notCase, text) {
  const control = await findField(this, field);
  const wanted = clean(text);
  if (notCase) {
    const { lines } = await fieldErrors(this, control);
    if (lines.includes(wanted)) {
      throw friendly({ message: `Expected the "${field}" field not to have the error "${text}", but it does.`, hint: 'The app writes the error under the field it refused.' });
    }
    return;
  }
  await eventually(this, () => fieldErrors(this, control), (seen) => seen.lines.includes(wanted), (seen) => ({
    message: `Expected the "${field}" field to have the error "${text}", but ${seen.lines.length ? `it has ${listed(seen.lines)}` : 'it has no error'} (${this.page.url()}).`,
    hint: 'The app writes the error of a refused form under the field (the element its aria-describedby names). An error the browser shows before sending is asserted with "the ... field should block submission as required".',
  }));
});

/**
 * Assert that a field carries no error: the app took its value, or the form
 * was not sent yet.
 *
 * Example #1: Then the "Title" field should have no error
 * Example #2: And the "Slug" field should have no error
 * Example #3: Then the "Email" field should have no error
 * Example #4: And the "Body" field should have no error
 * Example #5: Then the "Password" field should have no error
 */
Then(/^the "([^"]*)" field should have no error$/, async function (field) {
  const control = await findField(this, field);
  const seen = await fieldErrors(this, control);
  if (seen.lines.length || seen.invalid) {
    throw friendly({ message: `Expected the "${field}" field to have no error, but it has ${seen.lines.length ? listed(seen.lines) : 'the mark of a refused field'}.`, hint: 'The app marks a refused field (aria-invalid, class "form-error") and writes its error under it.' });
  }
});

/**
 * Assert that the browser refused to send a form because a required field is
 * empty, naming the field: the form stays on screen and no request is made.
 * The field is the one a person reads by that label (or its name). The
 * browser's message is the one the app gave the field, when it gave one.
 *
 * Example #1: Then the "Title" field should block submission as required
 * Example #2: Then the "Slug" field should block submission as required
 * Example #3: And the "Email" field should block submission as required
 * Example #4: Then the "Password" field should block submission as required
 * Example #5: And the "User" field should block submission as required
 */
Then(/^the "([^"]*)" field should block submission as required$/, async function (label) {
  const invalid = await this.page.evaluate(() => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const labelOf = (el) => {
      const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean);
      if (by.length) return norm(by.map((n) => n.textContent).join(' '));
      if (el.labels && el.labels[0]) return norm(el.labels[0].textContent);
      return norm(el.getAttribute('aria-label') || el.name || '');
    };
    const found = [];
    for (const form of document.forms) {
      if (form.noValidate) continue;
      for (const el of form.elements) {
        if (!el.willValidate || el.checkValidity()) continue;
        found.push({ label: labelOf(el), name: el.name || '', missing: el.validity.valueMissing, message: el.validationMessage });
      }
    }
    return found;
  });
  if (!invalid.length) {
    throw friendly({
      message: 'Expected the form to be blocked by an empty required field, but every field of the forms on the page passes the browser\'s checks.',
      hint: 'A form whose browser checks are off ("browser validation for the form ... is disabled") is checked by the app instead: assert the error under the field with "the ... field should have the error ...".',
    });
  }
  const wanted = label.trim().toLowerCase();
  const hit = invalid.find((field) => field.label.toLowerCase() === wanted || field.name.toLowerCase() === wanted)
    || invalid.find((field) => field.label.toLowerCase().startsWith(wanted));
  if (!hit || !hit.missing) {
    throw friendly({
      message: `Expected the "${label}" field to block the form as empty. The fields the browser refuses: ${invalid.map((field) => `"${field.label || field.name}" (${field.message})`).join(', ')}.`,
      hint: 'Leave the field empty and press the button that sends the form; the browser checks the required fields before it sends anything.',
    });
  }
});

/**
 * Assert that the address field of a form the app refused still holds the
 * address of an account of the users registry: the app gives back what was
 * typed, so a person does not type it again.
 *
 * Example #1: Then the "Email" field should hold the email address of "user"
 * Example #2: And the "Email" field should hold the email of "administrator"
 * Example #3: Then the "email" field should hold the email address of "administrator"
 * Example #4: And the "Email" field should hold the email address of "user"
 * Example #5: Then the "Email" field should hold the email of "user"
 */
Then(/^the "([^"]*)" field should hold the (email|email address) of "([^"]*)"$/, async function (field, part, handle) {
  const wanted = resolveUser(this, handle).email;
  const control = await findField(this, field);
  await eventually(this, () => control.inputValue().catch(() => ''), (value) => value === wanted, (value) => ({
    message: `Expected the "${field}" field to hold the ${part} of "${handle}" ("${wanted}"), but it holds "${value}".`,
    hint: 'A form the app refused comes back with what was typed in it.',
  }));
});

/**
 * Press a button of a form after its security token was replaced by one the
 * app never issued, as a forged form on another page, or a form left open
 * while the token behind it was renewed: the hidden field that carries the
 * token (named like "csrf" or "token") gets another value. An app that
 * protects its forms refuses the request; assert that with the next step (the
 * 403 error page, nothing saved).
 *
 * Example #1: When I press "Submit" with a forged token
 * Example #2: When we press "Login" with a forged token
 * Example #3: And I press "Submit" with a forged token
 * Example #4: When I press "Login" with a forged token
 * Example #5: And we press "Submit" with a forged token
 */
When(/^(I |we )*press "([^"]*)" with a forged token$/, async function (pronounCase, button) {
  const page = this.page;
  const control = page.getByRole('button', { name: button, exact: true }).filter({ visible: true });
  if (!(await control.count())) {
    throw friendly({ message: `No button "${button}" is on the page (${page.url()}).`, hint: 'Name the button by the text a person reads on it ("Submit", "Login").' });
  }
  const changed = await control.first().evaluate((el) => {
    const form = el.form || el.closest('form');
    if (!form) return [];
    const names = [];
    for (const input of form.querySelectorAll('input[type="hidden"]')) {
      if (!/csrf|xsrf|token/i.test(input.name || '')) continue;
      input.value = 'a-token-the-app-never-issued';
      names.push(input.name);
    }
    return names;
  });
  if (!changed.length) {
    throw friendly({
      message: `The form of the "${button}" button carries no security token (${page.url()}): no hidden field named like "csrf" or "token".`,
      hint: 'A form without a token is not protected from forged requests: the app adds one to every form it writes with its form helper.',
    });
  }
  await afterNavigation(this, () => control.first().click());
});
