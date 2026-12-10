'use strict';

// The lists and records the app's code generator writes for a table: a list
// with its pagination ("Page 1 of 2, showing 20 record(s) out of 25 total"),
// its pages, the column headers that sort it, and the page of one record with
// its fields side by side.
//
// The rows themselves are read and clicked with webship-js's own steps (I
// click "Edit" in the "..." row, I should see "..." in the "..." row, the
// table "..." should be sorted by "..." in "..." order, the table "..." should
// have N rows), and the confirmation of a delete with its dialog steps (I will
// accept the next dialog, the last dialog message should be "..."): this file
// adds only what the generated pages decide.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  currentPath,
  afterNavigation,
  eventually,
} = require('./cakephp-helpers');

const PAGINATION_HINT = 'The list is the page of a table with its pagination under it (.paginator: the page links and the line "Page 1 of 2, showing 20 record(s) out of 25 total"). Open the list first, for example "/articles".';

/** The pagination of the list on screen: its counter line and its page links. */
async function pagination(world) {
  return world.page.evaluate(() => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const box = document.querySelector('.paginator') || document.querySelector('.pagination') && document.querySelector('.pagination').parentElement;
    if (!box) return null;
    const counter = [...box.querySelectorAll('p')].map((p) => norm(p.textContent)).find((t) => /\bof\b/i.test(t)) || '';
    const links = [...box.querySelectorAll('li')].map((li) => ({
      text: norm(li.textContent),
      kind: ['first', 'prev', 'next', 'last'].find((k) => li.classList.contains(k)) || (li.classList.contains('active') ? 'active' : 'page'),
      disabled: li.classList.contains('disabled') || !li.querySelector('a[href]'),
    }));
    return { counter, links };
  }).catch(() => null);
}

/** The pagination, or a friendly error when the page has none. */
async function needPagination(world) {
  const seen = await pagination(world);
  if (!seen) {
    throw friendly({ message: `The page has no list with pagination (${currentPath(world)}).`, hint: PAGINATION_HINT });
  }
  return seen;
}

/**
 * Assert the page of the list on screen and how many pages it has, as its
 * counter line says ("Page 1 of 2, showing 20 record(s) out of 25 total").
 *
 * Example #1: Then the list should show page 1 of 2
 * Example #2: Then the list should show page 2 of 2
 * Example #3: And the list should show page 1 of 1
 * Example #4: Then the list should show page 2 of 3
 * Example #5: And the list should show page 1 of 2
 */
Then(/^the list should show page (\d+) of (\d+)$/, async function (page, pages) {
  await eventually(this, () => needPagination(this), (seen) => {
    const m = seen.counter.match(/Page (\d+) of (\d+)/i);
    return !!m && Number(m[1]) === Number(page) && Number(m[2]) === Number(pages);
  }, (seen) => ({
    message: `Expected the list to show page ${page} of ${pages}, but its counter says "${seen.counter || '(nothing)'}" (${currentPath(this)}).`,
    hint: PAGINATION_HINT,
  }));
});

/**
 * Assert how many records the list holds in all, as its counter line says
 * ("... out of 25 total"): the records of every page, not only the rows on
 * screen.
 *
 * Example #1: Then the list should count 25 records
 * Example #2: Then the list should count 26 records
 * Example #3: And the list should count 1 record
 * Example #4: Then the list should count 2 records
 * Example #5: And the list should count 25 records
 */
Then(/^the list should count (\d+) records?$/, async function (count) {
  await eventually(this, () => needPagination(this), (seen) => {
    const m = seen.counter.match(/out of (\d+)/i) || seen.counter.match(/of (\d+) (?:records?|total)/i);
    return !!m && Number(m[1]) === Number(count);
  }, (seen) => ({
    message: `Expected the list to count ${count} record(s), but its counter says "${seen.counter || '(nothing)'}" (${currentPath(this)}).`,
    hint: PAGINATION_HINT,
  }));
});

const PAGE_LINK = {
  next: 'li.next a[href]',
  previous: 'li.prev a[href]',
  first: 'li.first a[href]',
  last: 'li.last a[href]',
};

/**
 * Go to another page of the list on screen with its page links: the next or
 * the previous page, the first or the last one. The step fails when that link
 * is not there or is turned off (the previous page of the first page).
 *
 * Example #1: When I go to the next page of the list
 * Example #2: When we go to the previous page of the list
 * Example #3: And I go to the last page of the list
 * Example #4: When I go to the first page of the list
 * Example #5: And we go to the next page of the list
 */
When(/^(I |we )*go to the (next|previous|first|last) page of the list$/, async function (pronounCase, which) {
  const seen = await needPagination(this);
  const link = this.page.locator(`.paginator ${PAGE_LINK[which]}, .pagination ${PAGE_LINK[which]}`).first();
  if (!(await link.count())) {
    const shown = seen.links.map((l) => `${l.text}${l.disabled ? ' (off)' : ''}`);
    throw friendly({
      message: `The list has no link to the ${which} page (${seen.counter || currentPath(this)}). Its page links: ${listed(shown)}.`,
      hint: which === 'first' || which === 'last' ? 'The list shows the links to the first and last pages only when they are not next to the page on screen.' : 'The link is off on the first page (previous) and on the last page (next).',
    });
  }
  await afterNavigation(this, () => link.click());
});

/**
 * Go to a page of the list on screen by its number, with its page links.
 *
 * Example #1: When I go to page 2 of the list
 * Example #2: When we go to page 1 of the list
 * Example #3: And I go to page 2 of the list
 * Example #4: When I go to page 3 of the list
 * Example #5: And we go to page 1 of the list
 */
When(/^(I |we )*go to page (\d+) of the list$/, async function (pronounCase, number) {
  const seen = await needPagination(this);
  const link = this.page.locator('.paginator .pagination a, .pagination a').filter({ hasText: new RegExp(`^\\s*${number}\\s*$`) }).first();
  if (!(await link.count())) {
    throw friendly({ message: `The list has no link to page ${number} (${seen.counter}). Its page links: ${listed(seen.links.map((l) => l.text))}.`, hint: PAGINATION_HINT });
  }
  await afterNavigation(this, () => link.click());
});

/** The sort link of a column of the list on screen: the link of its header cell. */
function sortLink(world, column) {
  return world.page.locator('table thead th a, table tr th a').filter({ hasText: new RegExp(`^\\s*${String(column).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }).first();
}

/** How the sort link of a column marks it: "ascending", "descending" or "" (not sorted by it). */
async function sortMark(link) {
  const cls = (await link.getAttribute('class').catch(() => '')) || '';
  if (/\basc\b/.test(cls)) return 'ascending';
  if (/\bdesc\b/.test(cls)) return 'descending';
  return '';
}

/** The headers of the list on screen that sort it. */
async function sortable(world) {
  return world.page.locator('table thead th a, table tr th a').allInnerTexts().catch(() => []);
}

/**
 * Sort the list on screen by a column, as a person does: a click on the
 * column's header. "in descending order" clicks again until the header marks
 * that order (the first click sorts in ascending order).
 *
 * Example #1: When I sort the list by "Title"
 * Example #2: When I sort the list by "Title" in descending order
 * Example #3: And we sort the list by "Id" in descending order
 * Example #4: When I sort the list by "Created" in ascending order
 * Example #5: And I sort the list by "Email"
 */
When(/^(I |we )*sort the list by "([^"]*)"(?: in (ascending|descending) order)?$/, async function (pronounCase, column, order) {
  const wanted = order || 'ascending';
  for (let click = 0; click < 3; click += 1) {
    const link = sortLink(this, column);
    if (!(await link.count())) {
      throw friendly({ message: `The list has no column "${column}" to sort by (${currentPath(this)}). Its sortable columns: ${listed(await sortable(this))}.`, hint: 'Name the column by the text of its header; a column whose header is not a link cannot sort the list.' });
    }
    if ((await sortMark(link)) === wanted) return;
    await afterNavigation(this, () => link.click());
  }
  throw friendly({ message: `The list did not sort by "${column}" in ${wanted} order after three clicks on its header (${this.page.url()}).`, hint: 'The header link marks the column the list is sorted by with the class "asc" or "desc".' });
});

/**
 * Assert that the header of a column marks the list as sorted by it, in an
 * order: the class its link carries ("asc" or "desc"). The order of the rows
 * themselves is webship-js's step: the table "..." should be sorted by "..."
 * in "..." order.
 *
 * Example #1: Then the "Title" column should be marked as sorted in ascending order
 * Example #2: Then the "Id" column should be marked as sorted in descending order
 * Example #3: And the "Title" column should be marked as sorted in descending order
 * Example #4: Then the "Created" column should be marked as sorted in ascending order
 * Example #5: And the "Email" column should be marked as sorted in ascending order
 */
Then(/^the "([^"]*)" column should be marked as sorted in (ascending|descending) order$/, async function (column, order) {
  const link = sortLink(this, column);
  if (!(await link.count())) {
    throw friendly({ message: `The list has no column "${column}" (${currentPath(this)}). Its sortable columns: ${listed(await sortable(this))}.`, hint: 'Name the column by the text of its header.' });
  }
  const mark = await sortMark(link);
  if (mark !== order) {
    const marked = [];
    for (const name of await sortable(this)) {
      const m = await sortMark(sortLink(this, name.trim()));
      if (m) marked.push(`"${name.trim()}" (${m})`);
    }
    throw friendly({
      message: `Expected the "${column}" column to be marked as sorted in ${order} order, but it is ${mark ? `marked ${mark}` : 'not marked'}. ${marked.length ? `Marked: ${marked.join(', ')}.` : 'No column is marked: the list is in its own order.'}`,
      hint: 'Sort the list first ("I sort the list by ..."); the header link of the sorted column carries the class "asc" or "desc".',
    });
  }
});

/**
 * Assert a field of the record on screen, as the page of one record shows it:
 * a row of its table with the field's name in the header cell and its value
 * beside it ("Published" | "Yes"). The record's own table only: the tables of
 * related records under it are not read.
 *
 * Example #1: Then the record should show "Title" as "Sample article 01"
 * Example #2: Then the record should show "Published" as "Yes"
 * Example #3: And the record should show "Slug" as "sample-article-01"
 * Example #4: Then the record should show "User" as "administrator@example.com"
 * Example #5: And the record should show "Email" as "user@example.com"
 */
Then(/^the record should show "([^"]*)" as "([^"]*)"$/, async function (field, value) {
  const read = () => this.page.evaluate((name) => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const table = [...document.querySelectorAll('.view table, main table')].find((t) => !t.closest('.related'));
    if (!table) return null;
    const fields = {};
    for (const row of table.querySelectorAll('tr')) {
      const th = row.querySelector('th');
      const td = row.querySelector('td');
      if (th && td) fields[norm(th.textContent)] = norm(td.textContent);
    }
    return { fields, value: Object.prototype.hasOwnProperty.call(fields, name) ? fields[name] : undefined };
  }, field).catch(() => null);
  await eventually(this, read, (seen) => !!seen && seen.value === clean(value), (seen) => {
    if (!seen) return { message: `The page shows no record (${currentPath(this)}): it has no table of fields.`, hint: 'Open the page of one record first (the "View" link of its row).' };
    if (seen.value === undefined) return { message: `The record has no field "${field}". Its fields: ${listed(Object.keys(seen.fields))}.`, hint: 'Name the field as its header cell writes it.' };
    return { message: `Expected the record to show "${field}" as "${value}", but it shows "${seen.value}".`, hint: 'The value is the cell beside the field\'s header cell in the record\'s own table.' };
  }, budget(this));
});
