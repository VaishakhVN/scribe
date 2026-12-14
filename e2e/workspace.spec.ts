import { type Browser, type Page, expect, test } from '@playwright/test';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Document content' });
const title = (page: Page) => page.getByRole('textbox', { name: 'Document title' });
const saveStatus = (page: Page) => page.locator('.save-status');
const section = (page: Page, name: 'My documents' | 'Shared with me') =>
  page.getByRole('region', { name });
const unsavedDialog = (page: Page) => page.getByRole('dialog', { name: 'Save your changes first?' });
const demoUser = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Demo user' }).getByRole('button', { name });
/** Playwright pages never lose focus, so coming back to a window has to be simulated. */
const returnToWindow = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));
const uniqueTitle = (name: string) => `${name} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

/** Opens the app as a demo user in an isolated browser profile. Fails on any script error. */
async function openAs(browser: Browser, name: string, path = '/'): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (err) => expect.soft(err.message, 'uncaught page error').toBe(''));
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) expect.soft(message.text()).toBe('');
  });
  await page.goto(path);
  await page.getByRole('button', { name, exact: true }).click();
  await expect(demoUser(page, name)).toHaveAttribute('aria-pressed', 'true');
  return page;
}

async function createSaved(page: Page, name: string, text: string) {
  await page.getByRole('button', { name: 'New document' }).first().click();
  await title(page).fill(name);
  await editor(page).click();
  await page.keyboard.type(text);
  await save(page);
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(saveStatus(page)).toHaveText('All changes saved');
}

/** Changes the role of someone who already has access. */
async function changeRole(page: Page, name: string, role: 'Viewer' | 'Editor') {
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByLabel(`Role for ${name}`).selectOption(role);
  await expect(page.getByText(`${name} can now ${role === 'Viewer' ? 'view' : 'edit'}`)).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
}

async function setAccess(page: Page, button: string, role = 'Editor') {
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  if (button.startsWith('Give')) {
    await page.getByLabel(button.replace('Give access to', 'Role for')).selectOption(role);
  }
  await page.getByRole('button', { name: button }).click();
  const opposite = button.startsWith('Give')
    ? button.replace('Give access to', 'Remove access for')
    : button.replace('Remove access for', 'Give access to');
  await expect(page.getByRole('button', { name: opposite })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
}

test('creates, formats, saves and reopens a document', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  const name = uniqueTitle('Formatting');
  await page.getByRole('button', { name: 'New document' }).first().click();
  await title(page).fill(name);
  await editor(page).click();

  const style = page.getByLabel('Text style');
  const press = (label: string) => page.getByRole('button', { name: label, exact: true }).click();
  for (const level of [1, 2, 3]) {
    await style.selectOption(`Heading ${level}`);
    await page.keyboard.type(`Heading ${level}`);
    await page.keyboard.press('Enter');
  }
  for (const mark of ['Bold', 'Italic', 'Underline']) {
    await press(mark);
    await page.keyboard.type(mark);
    await press(mark);
    await page.keyboard.type(' ');
  }
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('second line');
  await page.keyboard.press('Enter');
  await press('Bulleted list');
  await page.keyboard.type('bullet');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await press('Numbered list');
  await page.keyboard.type('first');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.type('nested');

  await expect(saveStatus(page)).toHaveText('Unsaved changes');
  await save(page);
  const before = await editor(page).innerHTML();

  const expectFormatting = async () => {
    const content = editor(page);
    await expect(title(page)).toHaveValue(name);
    for (const level of [1, 2, 3]) {
      await expect(content.locator(`h${level}`)).toHaveText(`Heading ${level}`);
    }
    await expect(content.locator('strong')).toHaveText('Bold');
    await expect(content.locator('em')).toHaveText('Italic');
    await expect(content.locator('u')).toHaveText('Underline');
    await expect(content.locator('ul li')).toHaveText('bullet');
    await expect(content.locator('ol ol li')).toHaveText('nested');
    expect(await content.innerHTML()).toBe(before);
    await expect(saveStatus(page)).toHaveText('All changes saved');
  };

  await page.reload();
  await expectFormatting();

  await section(page, 'My documents').getByRole('button', { name: 'Welcome to Scribe' }).click();
  await expect(title(page)).toHaveValue('Welcome to Scribe');
  await section(page, 'My documents').getByRole('button', { name }).click();
  await expectFormatting();
});

test('undoes and redoes, and saves with the keyboard', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await page.getByRole('button', { name: 'New document' }).first().click();
  await editor(page).click();
  await page.keyboard.type('hello');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(editor(page)).not.toContainText('hello');
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(editor(page)).toContainText('hello');
  await page.keyboard.press('Control+s');
  await expect(saveStatus(page)).toHaveText('All changes saved');
});

test('imports a text file and explains files it cannot import', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  const name = uniqueTitle('Notes');
  const choose = async (fileName: string, content: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import file' }).click();
    await (await chooser).setFiles({
      name: fileName,
      mimeType: 'text/plain',
      buffer: Buffer.from(content),
    });
  };
  const alert = page.getByRole('alert');

  await choose('report.pdf', 'x');
  await expect(alert).toContainText('Only plain-text .txt files');
  await choose('empty.txt', '');
  await expect(alert).toContainText('is empty');
  await choose('blank.txt', '  \n ');
  await expect(alert).toContainText('This file is empty');
  await choose('big.txt', 'x'.repeat(200 * 1024 + 1));
  await expect(alert).toContainText('too large');

  await choose(`${name}.txt`, 'First\nsecond line\n\n<img src=x onerror=alert(1)>');
  await expect(title(page)).toHaveValue(name);
  await expect(editor(page).locator('p')).toHaveCount(2);
  await expect(editor(page).locator('p').first().locator('br')).toHaveCount(1);
  await expect(editor(page).locator('p').last()).toHaveText('<img src=x onerror=alert(1)>');
  await expect(editor(page).locator('img:not(.ProseMirror-separator)')).toHaveCount(0);
  await expect(page.getByText(`Imported “${name}.txt”`)).toBeVisible();

  // The import is an ordinary document: editable, saveable and still there after a refresh.
  await editor(page).click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' edited');
  await save(page);
  await page.reload();
  await expect(editor(page).locator('p').last()).toHaveText('<img src=x onerror=alert(1)> edited');
});

test('shares with Bob, denies Charlie, and revokes access', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  const name = uniqueTitle('Shared plan');
  await createSaved(alice, name, 'from alice');
  await setAccess(alice, 'Give access to Bob');
  const path = new URL(alice.url()).pathname;

  const bob = await openAs(browser, 'Bob');
  await expect(section(bob, 'My documents').getByRole('button', { name })).toHaveCount(0);
  await section(bob, 'Shared with me').getByRole('button', { name }).click();
  await expect(bob.getByRole('heading', { name })).toBeVisible();
  await expect(bob.getByText('Shared by Alice')).toBeVisible();
  await expect(title(bob)).toHaveCount(0);
  await expect(bob.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);

  await editor(bob).click();
  await bob.keyboard.press('Control+End');
  await bob.keyboard.type(' and bob');
  await save(bob);
  await alice.reload();
  await expect(editor(alice)).toHaveText('from alice and bob');

  const charlie = await openAs(browser, 'Charlie', path);
  await expect(charlie.getByText('This document could not be opened')).toBeVisible();
  await expect(charlie.getByRole('button', { name })).toHaveCount(0);
  await expect(charlie.getByText('from alice')).toHaveCount(0);

  // Bob is in the middle of an edit when access is removed.
  await editor(bob).click();
  await bob.keyboard.type('late edit ');
  await setAccess(alice, 'Remove access for Bob');
  await bob.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(bob.getByRole('alert')).toContainText('You no longer have access');
  await expect(editor(bob)).toContainText('late edit');
  await bob.getByRole('button', { name: 'Save my edits as a copy' }).click();
  await expect(title(bob)).toHaveValue(`${name} (my copy)`);
  await expect(editor(bob)).toContainText('late edit');
  await expect(section(bob, 'Shared with me').getByRole('button', { name })).toHaveCount(0);
  await bob.goto(path);
  await expect(bob.getByText('This document could not be opened')).toBeVisible();
});

test('never overwrites a newer version', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  const name = uniqueTitle('Conflict');
  await createSaved(alice, name, 'original');
  await setAccess(alice, 'Give access to Bob');
  const path = new URL(alice.url()).pathname;
  const bob = await openAs(browser, 'Bob', path);

  const conflict = async (text: string) => {
    await editor(alice).click();
    await alice.keyboard.type(`alice ${text} `);
    await editor(bob).click();
    await bob.keyboard.type(`bob ${text} `);
    await save(alice);
    await bob.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(bob.getByRole('alert')).toContainText('Someone else saved a newer version');
    await expect(saveStatus(bob)).toHaveText('Not saved');
    await expect(editor(bob)).toContainText(`bob ${text}`);
  };

  await conflict('one');
  await bob.getByRole('button', { name: 'Discard my edits and load latest' }).click();
  await expect(editor(bob)).toContainText('alice one');
  await expect(editor(bob)).not.toContainText('bob one');
  await expect(saveStatus(bob)).toHaveText('All changes saved');

  await conflict('two');
  await bob.getByRole('button', { name: 'Save my edits as a copy' }).click();
  await expect(title(bob)).toHaveValue(`${name} (my copy)`);
  await expect(editor(bob)).toContainText('bob two');

  await alice.reload();
  await expect(editor(alice)).toContainText('alice two');
  await expect(editor(alice)).not.toContainText('bob');
});

test('protects unsaved edits when leaving a document', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  const name = uniqueTitle('Unsaved');
  await createSaved(page, name, 'saved ');
  const welcome = section(page, 'My documents').getByRole('button', { name: 'Welcome to Scribe' });
  const dialog = unsavedDialog(page);

  // Switching documents: keep editing, then save and continue.
  await page.keyboard.press('Control+End');
  await editor(page).pressSequentially('kept');
  await welcome.click();
  await expect(dialog.getByRole('button', { name: 'Save and continue' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(editor(page)).toContainText('kept');
  await welcome.click();
  await dialog.getByRole('button', { name: 'Save and continue' }).click();
  await expect(title(page)).toHaveValue('Welcome to Scribe');
  await section(page, 'My documents').getByRole('button', { name }).click();
  await expect(editor(page)).toContainText('kept');

  // Switching users: cancelling leaves the user unchanged, discarding switches.
  await title(page).fill(`${name} renamed`);
  await demoUser(page, 'Bob').click();
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(demoUser(page, 'Alice')).toHaveAttribute('aria-pressed', 'true');
  await expect(title(page)).toHaveValue(`${name} renamed`);

  // Reloading: the browser asks first.
  const prompt = page.waitForEvent('dialog');
  // Not awaited: Playwright's reload never settles when the prompt is dismissed.
  void page.evaluate(() => window.location.reload()).catch(() => {});
  const browserDialog = await prompt;
  expect(browserDialog.type()).toBe('beforeunload');
  await browserDialog.dismiss();
  await expect(title(page)).toHaveValue(`${name} renamed`);

  await demoUser(page, 'Bob').click();
  await dialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(demoUser(page, 'Bob')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Hello, Bob')).toBeVisible();
  await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('keeps edits when saving fails, including typing during a slow save', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await createSaved(page, uniqueTitle('Failures'), 'start ');

  await page.context().setOffline(true);
  await editor(page).pressSequentially('offline ');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Cannot reach the server');
  await expect(editor(page)).toContainText('offline');
  await page.context().setOffline(false);
  await save(page);
  await expect(page.getByRole('alert')).toHaveCount(0);

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/documents/*', async (route) => {
    if (route.request().method() === 'PATCH') await held;
    await route.continue();
  });
  await editor(page).pressSequentially('one ');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(saveStatus(page)).toHaveText('Saving…');
  await editor(page).pressSequentially('two ');
  release();
  await expect(saveStatus(page)).toHaveText('Unsaved changes');
  await save(page);
  await page.reload();
  await expect(editor(page)).toContainText('two');
});

test('does not save as another user after a second tab switches user', async ({ browser }) => {
  const first = await openAs(browser, 'Alice');
  await createSaved(first, uniqueTitle('Tabs'), 'text ');
  const second = await first.context().newPage();
  await second.goto('/');
  await demoUser(second, 'Bob').click();
  await expect(second.getByText('Hello, Bob')).toBeVisible();

  await editor(first).pressSequentially('more ');
  await first.getByRole('button', { name: 'Save', exact: true }).click();
  await first.getByRole('button', { name: 'Continue as Alice' }).click();
  await expect(editor(first)).toContainText('more');
  await save(first);
});

test('warns that the demo is shared, before and after sign-in', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle('Scribe');
  const notice = page.getByText('Do not enter private information');
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: 'Alice', exact: true }).click();
  await expect(page.getByText('Hello, Alice')).toBeVisible();
  await expect(notice).toBeVisible();
});

test('suggests a private window for using two demo users at once', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  const tip = page.getByText('open one of them in a private window');
  await expect(tip).toBeVisible();
  await page.getByRole('button', { name: 'Alice', exact: true }).click();
  await expect(page.getByText('Hello, Alice')).toBeVisible();
  await expect(tip).toBeVisible();
});

test('shows that the owner can edit the title', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await createSaved(page, uniqueTitle('Editable'), 'text');
  // Without hovering or focusing: touch screens have no hover.
  await expect(title(page)).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await expect(page.getByTitle('Rename document').locator('svg')).toBeVisible();

  // A title is one line: pasted line breaks become spaces and Enter moves to the text.
  const pasted = uniqueTitle('Pasted');
  await title(page).fill(`${pasted}\nsecond line`);
  await expect(title(page)).toHaveValue(`${pasted} second line`);
  await title(page).press('Enter');
  await expect(editor(page)).toBeFocused();
  await expect(title(page)).toHaveValue(`${pasted} second line`);
});

for (const width of [1280, 375]) {
  test(`keeps long titles readable at ${width}px`, async ({ browser }) => {
    const page = await openAs(browser, 'Alice');
    await page.setViewportSize({ width, height: 740 });
    const name = `${uniqueTitle('Long')} ${'planning notes for the spring launch '.repeat(3)}end`;
    await page.getByRole('button', { name: 'New document' }).last().click();
    await title(page).fill(name);
    await save(page);

    const hidden = await title(page).evaluate((el) => ({
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }));
    expect(hidden).toEqual({ x: 0, y: 0 });

    if (width < 760) await page.getByRole('button', { name: 'Documents', exact: true }).click();
    const entry = section(page, 'My documents').getByTitle(name);
    await expect(entry).toBeVisible();
    const layout = await entry.evaluate((el) => {
      const list = el.closest('.document-lists')!;
      return {
        shortened: el.scrollWidth > el.clientWidth,
        ellipsis: getComputedStyle(el).textOverflow,
        listOverflow: list.scrollWidth - list.clientWidth,
      };
    });
    expect(layout).toEqual({ shortened: true, ellipsis: 'ellipsis', listOverflow: 0 });
  });
}

test('works on a narrow screen', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await page.setViewportSize({ width: 375, height: 740 });
  await expect(page.getByRole('navigation')).toBeHidden();
  await page.getByRole('button', { name: 'Documents', exact: true }).click();
  await section(page, 'My documents').getByRole('button', { name: 'Welcome to Scribe' }).click();
  await expect(editor(page)).toBeVisible();
  await expect(page.getByRole('navigation')).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('gives view-only access by default and shows viewers a read-only document', async ({
  browser,
}) => {
  const alice = await openAs(browser, 'Alice');
  const name = uniqueTitle('Read only');
  await createSaved(alice, name, 'for reading');
  await alice.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(alice.getByLabel('Role for Bob')).toHaveValue('viewer');
  await alice.getByRole('button', { name: 'Give access to Bob' }).click();
  await expect(alice.getByText('Bob can now view, but not edit.')).toBeVisible();
  // The keyboard stays where it was, on the same person's button.
  await expect(alice.getByRole('button', { name: 'Remove access for Bob' })).toBeFocused();

  const bob = await openAs(browser, 'Bob', new URL(alice.url()).pathname);
  const text = bob.getByRole('region', { name: 'Document content' });
  await expect(text).toHaveText('for reading');
  await expect(text).toHaveAttribute('contenteditable', 'false');
  await expect(bob.locator('.document-actions')).toHaveText('View only');
  await expect(bob.getByText('You can read this document but not change it.')).toBeVisible();
  await expect(bob.getByRole('toolbar')).toHaveCount(0);
  await expect(title(bob)).toHaveCount(0);
  await expect(section(bob, 'Shared with me').getByRole('button', { name })).toContainText('View only');

  const requests: string[] = [];
  bob.on('request', (request) => requests.push(request.method()));
  await text.click();
  await bob.keyboard.type('typed');
  await bob.keyboard.press('Control+b');
  await bob.keyboard.press('Control+s');
  await expect(text).toHaveText('for reading');
  expect(requests).not.toContain('PATCH');
});

test('follows role changes while the document is open', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  await createSaved(alice, uniqueTitle('Changing roles'), 'first');
  await setAccess(alice, 'Give access to Bob', 'Viewer');
  const bob = await openAs(browser, 'Bob', new URL(alice.url()).pathname);
  await expect(bob.getByRole('region', { name: 'Document content' })).toHaveText('first');

  // Viewer to editor, also picking up text saved in the meantime.
  await editor(alice).press('Control+End');
  await alice.keyboard.type(' second');
  await save(alice);
  await changeRole(alice, 'Bob', 'Editor');
  await returnToWindow(bob);
  await expect(bob.getByText('You can now edit this document.')).toBeVisible();
  await expect(editor(bob)).toHaveText('first second');
  await editor(bob).press('Control+End');
  await bob.keyboard.type(' third');
  await save(bob);

  // Editor to viewer with nothing unsaved.
  await changeRole(alice, 'Bob', 'Viewer');
  await returnToWindow(bob);
  await expect(bob.getByText('You can now only view this document.')).toBeVisible();
  await expect(bob.getByRole('region', { name: 'Document content' })).toHaveText('first second third');
  await expect(bob.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
});

test('keeps unsaved edits when an editor becomes a viewer', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  const name = uniqueTitle('Downgraded');
  await createSaved(alice, name, 'original');
  await setAccess(alice, 'Give access to Bob');
  const path = new URL(alice.url()).pathname;
  const bob = await openAs(browser, 'Bob', path);
  await editor(bob).press('Control+End');
  await bob.keyboard.type(' unsaved work');

  await changeRole(alice, 'Bob', 'Viewer');
  const refreshed = bob.waitForResponse((res) => res.url().endsWith('/api/documents'));
  await returnToWindow(bob);
  await refreshed;
  await expect(editor(bob)).toHaveText('original unsaved work');

  await bob.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(bob.getByRole('alert')).toContainText('Your access is now view only');
  await expect(bob.getByText('You can edit the content.')).toHaveCount(0);
  await expect(editor(bob)).toHaveText('original unsaved work');
  await bob.getByRole('button', { name: 'Save my edits as a copy' }).click();
  await expect(title(bob)).toHaveValue(`${name} (my copy)`);
  await expect(editor(bob)).toHaveText('original unsaved work');

  await bob.goto(path);
  await expect(bob.getByRole('region', { name: 'Document content' })).toHaveText('original');
});

test('names each tab after its document and user', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await expect(page).toHaveTitle('Alice · Scribe');
  const name = uniqueTitle('Tab');
  await createSaved(page, name, 'text');
  await expect(page).toHaveTitle(`${name} · Alice · Scribe`);
  await demoUser(page, 'Bob').click();
  await expect(page).toHaveTitle('Bob · Scribe');
});

test('starts a new document with its title selected', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await page.getByRole('button', { name: 'New document' }).first().click();
  await expect(title(page)).toBeFocused();
  await page.keyboard.type('Typed straight away');
  await expect(title(page)).toHaveValue('Typed straight away');
});

test('switches user only when a user is chosen, not while moving the focus', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await demoUser(page, 'Alice').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await expect(demoUser(page, 'Bob')).toBeFocused();
  await expect(demoUser(page, 'Alice')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Hello, Bob')).toBeVisible();
});

test('keeps the document list usable in a short window', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await page.setViewportSize({ width: 1280, height: 500 });
  const list = await page.locator('.document-lists').boundingBox();
  expect(list!.height).toBeGreaterThan(150);
  await page.getByText('Do not enter private information').scrollIntoViewIfNeeded();
  await expect(page.getByText('Do not enter private information')).toBeInViewport();
});

test('moves keyboard focus into the narrow-screen menu and back', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  await page.setViewportSize({ width: 375, height: 740 });
  const menu = page.getByRole('button', { name: 'Documents', exact: true });
  await menu.press('Enter');
  await expect(page.getByRole('navigation').getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
});

test('lists recent documents on the welcome screen at every width', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  const name = uniqueTitle('Recent');
  await createSaved(alice, name, 'text');
  await setAccess(alice, 'Give access to Bob', 'Viewer');

  const bob = await openAs(browser, 'Bob');
  const entry = bob.getByRole('region', { name: 'Recent documents' }).getByRole('button', { name });
  await expect(entry).toContainText('Alice');
  await expect(entry).toContainText('Viewer');
  for (const width of [1280, 1001, 1000, 800, 761, 375]) {
    await bob.setViewportSize({ width, height: 740 });
    const box = await entry.getByText(name).boundingBox();
    expect(box!.width, `title width at ${width}px`).toBeGreaterThan(150);
  }
  await entry.click();
  await expect(bob.getByRole('region', { name: 'Document content' })).toHaveText('text');
});

test('moves between workspace pages and back from a document without losing edits', async ({
  browser,
}) => {
  const page = await openAs(browser, 'Alice');
  const name = uniqueTitle('Navigation');
  await createSaved(page, name, 'text');
  const heading = (text: string) => page.getByRole('heading', { level: 1, name: text, exact: true });
  const nav = (text: string) =>
    page.getByRole('navigation').getByRole('button', { name: text, exact: true });

  await nav('My documents').click();
  await expect(heading('My documents')).toBeVisible();
  await expect(nav('My documents')).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle('My documents · Alice · Scribe');
  expect(new URL(page.url()).pathname).toBe('/');
  await page.getByRole('main').getByRole('button', { name }).click();

  // Leaving with unsaved edits asks first, then returns to the page the document came from.
  await editor(page).press('Control+End');
  await page.keyboard.type(' unsaved');
  await page.getByRole('button', { name: 'Back to My documents' }).click();
  await unsavedDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(editor(page)).toHaveText('text unsaved');
  await nav('Home').click();
  await unsavedDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await page.getByRole('button', { name: 'Back to My documents' }).click();
  await unsavedDialog(page).getByRole('button', { name: 'Save and continue' }).click();
  await expect(heading('My documents')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name }).click();
  await expect(editor(page)).toHaveText('text unsaved');

  await nav('Shared with me').click();
  await expect(heading('Shared with me')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name })).toHaveCount(0);
});

test('searches only documents the user can open', async ({ browser }) => {
  const alice = await openAs(browser, 'Alice');
  const shared = uniqueTitle('Résumé review');
  const hidden = uniqueTitle('Résumé private');
  await createSaved(alice, hidden, 'secret');
  await createSaved(alice, shared, 'text');
  await setAccess(alice, 'Give access to Bob', 'Viewer');

  const bob = await openAs(browser, 'Bob');
  const main = bob.getByRole('main');
  await bob.getByRole('searchbox').fill(`review resume ${shared.split(' ')[2]}`);
  await expect(bob.getByRole('status')).toHaveText('1 document found');
  await expect(main.getByRole('button', { name: shared })).toBeVisible();
  await bob.getByRole('searchbox').fill(hidden);
  await expect(bob.getByText('No titles match')).toBeVisible();
  await expect(main.getByRole('button', { name: hidden })).toHaveCount(0);
  await bob.getByRole('button', { name: 'Clear search' }).click();
  await expect(bob.getByRole('searchbox')).toBeFocused();
  await main.getByRole('button', { name: shared }).click();
  await expect(bob.locator('.document-actions')).toHaveText('View only');
});

for (const [template, sections] of [
  ['Meeting notes', ['Agenda', 'Decisions', 'Action items']],
  ['Project brief', ['Summary', 'Goals', 'Scope', 'Milestones', 'Open questions']],
] as const) {
  test(`creates an editable document from the ${template} template`, async ({ browser }) => {
    const page = await openAs(browser, 'Alice');
    await page.getByRole('main').getByRole('button', { name: `${template} ` }).first().click();
    await expect(title(page)).toHaveValue(template);
    await expect(title(page)).toBeFocused();
    const name = uniqueTitle(template);
    await page.keyboard.type(name);
    await expect(editor(page).locator('h2')).toHaveText([...sections]);
    await editor(page).press('Control+End');
    await page.keyboard.type(' edited');
    await save(page);
    await page.reload();
    await expect(title(page)).toHaveValue(name);
    await expect(editor(page).locator('h2')).toHaveText([...sections]);
    await expect(editor(page)).toContainText(' edited');
  });
}

test('imports a text file from the workspace', async ({ browser }) => {
  const page = await openAs(browser, 'Alice');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import a text file' }).click();
  const name = uniqueTitle('From home');
  await (
    await chooser
  ).setFiles({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(title(page)).toHaveValue(name);
});

test('explains empty pages', async ({ browser }) => {
  const page = await openAs(browser, 'Charlie');
  await page.route('**/api/documents', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { owned: [], shared: [] } })
      : route.continue(),
  );
  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'Shared with me', exact: true }).click();
  await expect(page.getByText('Nothing shared with you yet')).toBeVisible();
  await nav.getByRole('button', { name: 'My documents', exact: true }).click();
  await page.getByRole('button', { name: 'Create a document' }).click();
  await expect(title(page)).toHaveValue('Untitled document');
});

test('follows the system theme until one is chosen, then remembers the choice', async ({
  browser,
}) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) expect.soft(message.text()).toBe('');
  });
  const background = page.locator('html');
  const [light, dark] = ['rgb(255, 255, 255)', 'rgb(29, 33, 32)'];
  await page.goto('/');
  await expect(background).toHaveCSS('background-color', dark);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(background).toHaveCSS('background-color', light);
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();

  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(background).toHaveCSS('background-color', dark);
  await page.getByRole('button', { name: 'Alice', exact: true }).click();
  await page.reload();
  await expect(background).toHaveCSS('background-color', dark);
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(page.getByText('Hello, Alice')).toBeVisible();
  await expect(background).toHaveCSS('background-color', light);
});
