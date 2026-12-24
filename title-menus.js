(function () {
  'use strict';

  const motion = document.querySelector('#titleMotion');
  const pace = document.querySelector('#titleWatchSpeed');
  const titleStatus = document.querySelector('#titleStatus');
  // Populate Today's Saturday Gauntlet hero button with local daily number and streak.
  const gLabel = document.querySelector('#titleGauntletLabel');
  const gMeta = document.querySelector('#titleGauntletMeta');
  if (gLabel && gMeta) {
    const now = new Date();
    const seed = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const num = globalThis.CallSheet?.battle?.gauntletDailyNumber?.(seed);
    gLabel.textContent = num ? `Gauntlet #${num}` : 'Today’s Gauntlet';
    let streak = 0;
    try {
      const raw = JSON.parse(localStorage.getItem('callSheetGauntletStreakV1') || '{}');
      const dates = new Set((Array.isArray(raw.dates) ? raw.dates : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)));
      const cur = new Date(seed + 'T12:00:00');
      const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!dates.has(seed)) cur.setDate(cur.getDate() - 1);
      while (dates.has(fmt(cur))) { streak++; cur.setDate(cur.getDate() - 1); }
    } catch {}
    gMeta.innerHTML = '5 drives · Daily challenge' + (streak > 0 ? ` <span class="title-gauntlet-streak">${streak}d streak</span>` : '');
  }
  document.querySelector('#titleResetOptions').addEventListener('click', () => {
    motion.checked = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    pace.value = '850';
    titleStatus.textContent = 'Motion and pace reset. Save to keep these settings.';
    motion.focus();
  });

  const about = document.querySelector('#titleAboutPanel');
  const version = document.querySelector('[data-title-version]').textContent.trim();
  about.querySelector('[data-about-version]').textContent = version;
  about.querySelector('[data-about-battle-build]').textContent =
    document.querySelector('meta[name="call-sheet-build"]')?.content || 'Development';
  if (window.DynastyStorage?.kind === 'desktop') {
    about.querySelector('[data-about-save-heading]').textContent = 'Desktop saves + complete exports';
  }

  const issueLink = about.querySelector('[data-about-report] a');
  if (window.DynastyDesktopShell?.isDesktop && issueLink) {
    issueLink.addEventListener('click', async event => {
      event.preventDefault();
      try { await window.DynastyDesktopShell.openExternal(issueLink.href); }
      catch { reportStatus.textContent = 'Open this address in a browser to report a problem. ' + issueLink.href; }
    });
  }
  const reportButton = about.querySelector('[data-about-copy-report]');
  const reportStatus = about.querySelector('[data-about-report-status]');
  reportButton.addEventListener('click', async () => {
    const report = window.DynastyCrashGuard?.report?.() || `Call Sheet ${version}\n${navigator.userAgent}`;
    try {
      await navigator.clipboard.writeText(report);
      reportStatus.textContent = 'Details copied. Paste them into the issue.';
    } catch {
      let field = about.querySelector('[data-about-report-text]');
      if (!field) {
        field = document.createElement('textarea');
        field.dataset.aboutReportText = '';
        field.readOnly = true;
        field.setAttribute('aria-label', 'Problem details');
        field.className = 'title-about-report-text';
        reportStatus.after(field);
      }
      field.value = report;
      field.focus();
      field.select();
      reportStatus.textContent = 'Select and copy the details below.';
    }
  });
})();
