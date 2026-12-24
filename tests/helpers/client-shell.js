// Maps every Dynasty tab to its 7-hub sidebar parent so browser tests can open any route cleanly.
const HUB_FOR_TAB = {
  dashboard: 'dashboard',
  gamelab: 'gamelab',
  deckroom: 'deckroom',
  collection: 'deckroom',
  roster: 'roster',
  depth: 'roster',
  development: 'roster',
  recruiting: 'recruiting',
  program: 'program',
  staff: 'program',
  offseason: 'program',
  season: 'season',
  stats: 'season',
  newsletter: 'season',
  history: 'season',
  records: 'season',
  legacy: 'season',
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

// Opens any Dynasty tab through the 7-hub sidebar and (when it's a sub-tab) #clientHubSubnav.
async function openShellTab(page, tab) {
  const hub = HUB_FOR_TAB[tab] || tab;
  const quick = page.locator(`.client-mobile-nav [data-client-tab="${hub}"]`);
  if (await quick.count() && await quick.isVisible()) {
    await quick.click();
  } else {
    const more = page.locator('.client-mobile-nav [data-client-more]');
    if (await more.count() && await more.isVisible() && !await page.$eval('#app', el => el.classList.contains('client-rail-open')))
      await more.click();
    await page.locator(`#clientRail [data-client-tab="${hub}"]`).click();
  }
  if (hub !== tab) {
    await page.locator(`#clientHubSubnav [data-client-tab="${tab}"]`).waitFor({ state: 'visible' });
    await page.locator(`#clientHubSubnav [data-client-tab="${tab}"]`).click();
  }
  await page.locator(`#${tab}.active`).waitFor();
}

module.exports = { clickShellUtility, openShellTab, HUB_FOR_TAB };
