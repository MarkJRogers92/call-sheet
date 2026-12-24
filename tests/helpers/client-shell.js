// Maps every Dynasty tab to the sidebar item that holds it, so browser tests can open any route cleanly.
const HUB_FOR_TAB = {
  dashboard: 'week', gamelab: 'prep', deckroom: 'playbook', collection: 'playbook',
  roster: 'roster', depth: 'lineup', development: 'training', staff: 'staff',
  recruiting: 'recruiting', offseason: 'offseason', program: 'program', legacy: 'career',
  season: 'league', stats: 'league', newsletter: 'news', history: 'history', records: 'history',
};

// Clicks a control that lives in the client shell's "Dynasty & Saves" utilities, opening the
// mobile rail and the utilities disclosure first the way a player would.
async function clickShellUtility(page, selector) {
  const shell = page.locator('#clientRail');
  if (await shell.count()) {
    const quick = page.locator('.client-mobile-nav');
    if (await quick.count() && await quick.isVisible() && !await page.$eval('#app', el => el.classList.contains('client-rail-open')))
      await page.click('[data-client-more]');
    const details = page.locator('.client-utilities');
    if (await details.count() && !await details.evaluate(el => el.open)) await details.locator('summary').click();
  }
  await page.locator(selector).click();
}

// Clicks one sidebar item, opening the phone menu first when the sidebar is tucked away.
async function openShellItem(page, item) {
  const more = page.locator('.client-mobile-nav [data-client-more]');
  if (await more.count() && await more.isVisible() && !await page.$eval('#app', el => el.classList.contains('client-rail-open')))
    await more.click();
  await page.locator(`#clientRail [data-client-item="${item}"]`).click();
}

// Opens any Dynasty tab the way a player would: phone bar or sidebar item, then its page row.
async function openShellTab(page, tab) {
  const item = HUB_FOR_TAB[tab];
  const quick = page.locator(`.client-mobile-nav [data-client-tab="${tab}"]`);
  if (await quick.count() && await quick.isVisible()) {
    await quick.click();
  } else {
    await openShellItem(page, item);
  }
  if (!await page.locator(`#${tab}.active`).count())
    await page.locator(`#clientHubSubnav [data-client-tab="${tab}"]`).first().click();
  await page.locator(`#${tab}.active`).waitFor();
}

// Opens one page of a tab from the row under the header, for example ('dashboard', 'staff').
async function openView(page, tab, view) {
  if (!await page.locator(`#${tab}.active`).count()) await openShellTab(page, tab);
  const button = page.locator(`#clientHubSubnav [data-client-tab="${tab}"][data-client-view="${view}"]`);
  // Program's pages are shared by two sidebar items, so the page may sit under the other one.
  if (!await button.count()) await openShellItem(page, await page.evaluate(([t, v]) => window.DynastySubpages.itemFor(t, v).key, [tab, view]));
  await button.click();
  await page.waitForFunction(([t, v]) => document.querySelector(`#${t}`)?.dataset.view === v, [tab, view]);
}

// Go to the page that holds a block, the way a player would, and wait until the block is on screen.
async function openBlock(page, selector, { timeout = 15000 } = {}) {
  await page.waitForSelector(selector, { state: 'attached', timeout });
  const at = await page.evaluate(sel => {
    const el = document.querySelector(sel), tab = el.closest('main > .tab')?.id;
    if (!tab || el.checkVisibility()) return null;
    return { tab, view: window.DynastySubpages.viewsFor(el)[0] };
  }, selector);
  if (at?.view) await openView(page, at.tab, at.view);
  await page.waitForSelector(selector, { state: 'visible', timeout });
}

module.exports = { clickShellUtility, openShellTab, openView, openBlock, HUB_FOR_TAB };
