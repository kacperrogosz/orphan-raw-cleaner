'use strict';

/**
 * End-to-end smoke test: starts the real app window and clicks through the whole workflow.
 *   npx electron scripts/e2e-smoke.js <session folder (a throwaway copy!)> <screenshot folder>
 * The session folder must contain fake/copied photos only. Never point it at real originals.
 */

const { app, BrowserWindow, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const [sessionDir, shotDir] = process.argv.slice(-2).map(p => path.resolve(p));
fs.mkdirSync(shotDir, { recursive: true });

// Record "open in browser" requests instead of really opening the browser.
const opened = [];
shell.openExternal = async url => { opened.push(url); };

require('../main.js');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
}

app.whenReady().then(async () => {
  await sleep(1500);
  const win = BrowserWindow.getAllWindows()[0];
  const wc = win.webContents;
  const js = code => wc.executeJavaScript(`(async () => { ${code} })()`);
  const shot = async name => fs.writeFileSync(path.join(shotDir, name + '.png'), (await wc.capturePage()).toPNG());
  const waitIdle = async () => { for (let i = 0; i < 100 && await js('return document.body.style.cursor === "progress"'); i++) await sleep(100); await sleep(200); };
  const click = async id => { await js(`document.getElementById(${JSON.stringify(id)}).click()`); await sleep(300); await waitIdle(); };
  const confirmOk = async () => { await sleep(300); await js('document.getElementById("btn-confirm-ok").click()'); await sleep(400); await waitIdle(); };
  const text = id => js(`return document.getElementById(${JSON.stringify(id)}).textContent`);
  const visible = id => js(`return document.getElementById(${JSON.stringify(id)}).style.display !== 'none'`);
  const count = (...p) => fs.existsSync(path.join(sessionDir, ...p)) ? fs.readdirSync(path.join(sessionDir, ...p)).filter(f => fs.statSync(path.join(sessionDir, ...p, f)).isFile()).length : 0;

  try {
    await js('localStorage.setItem("lang","en")');
    await wc.reload();
    await sleep(1200);
    await shot('01-start');

    // Guard: a drive root is refused
    await js('document.getElementById("folder-path").value = "C:\\\\"');
    await click('btn-verify-path');
    check('drive root refused', !(await visible('path-verified-badge')));
    check('folder error shown under the folder box (not only in the log)',
      (await visible('folder-status')) && (await text('folder-status')).includes('whole drive'));
    await shot('01b-folder-error');

    await js(`document.getElementById("folder-path").value = ${JSON.stringify(sessionDir)}`);
    await click('btn-verify-path');
    check('session folder accepted', await visible('path-verified-badge'));
    check('folder error cleared after a good folder', !(await visible('folder-status')));
    check('culling hint shown in step 3', (await js('return document.querySelector(".cull-hint").textContent')).includes('photo viewer'));

    // Step 1: rename & merge
    await click('btn-analyze-rename');
    check('rename analysis: 10 shots', (await text('rename-total-groups')) === '10');
    await js('const p=document.getElementById("rename-prefix"); p.value="Test"; p.dispatchEvent(new Event("input"))');
    await click('btn-execute-rename');
    await shot('02-rename-confirm');
    check('rename confirm dialog shown', await visible('confirm-modal'));
    await confirmOk();
    check('rename: 20 files in main folder', count() === 20, `(found ${count()})`);
    check('undo bar shown after rename', await visible('history-bar'));

    // Step 2: split
    await click('btn-analyze-split');
    await click('btn-execute-split');
    await confirmOk();
    check('split: 10 JPG + 10 RAW', count('JPG') === 10 && count('RAW') === 10, `(JPG ${count('JPG')}, RAW ${count('RAW')})`);
    check('split result + "cull next" shown in the card',
      (await visible('split-status')) && (await text('split-status')).includes('photo viewer'));
    await sleep(500);
    await shot('02b-after-split');

    // Cull: the "photographer" deletes 3 JPGs
    for (const n of [2, 5, 9]) fs.rmSync(path.join(sessionDir, 'JPG', `Test_${n}.jpg`));

    // Step 3: cleanup
    await click('btn-analyze-cleanup');
    await shot('03-cleanup-analysis');
    check('cleanup finds 3 orphans', (await text('cleanup-orphaned-count')) === '3');
    await click('btn-execute-cleanup');
    await shot('04-cleanup-confirm');
    // Cancel first: nothing may change
    await js('document.getElementById("btn-confirm-cancel").click()');
    await sleep(300);
    check('cancel changes nothing', count('RAW') === 10);
    await click('btn-execute-cleanup');
    await confirmOk();
    check('cleanup: 7 RAW left', count('RAW') === 7, `(found ${count('RAW')})`);
    const trash = path.join(sessionDir, '_OrphanRawCleaner_Trash');
    const batch = fs.readdirSync(trash).find(n => n.startsWith('cleanup_'));
    check('orphans in trash with manifest', !!batch && count('_OrphanRawCleaner_Trash', batch, 'RAW') === 3 &&
      fs.existsSync(path.join(trash, batch, 'manifest.csv')));
    check('cleanup result + trash guidance shown in the card',
      (await visible('cleanup-status')) && (await text('cleanup-status')).includes('_OrphanRawCleaner_Trash') &&
      !!(await js('return !!document.getElementById("btn-status-open-trash")')));
    await sleep(500);
    await shot('05-after-cleanup');

    // Undo cleanup
    await click('btn-undo');
    await shot('06-undo-confirm');
    await confirmOk();
    check('undo restores 10 RAW', count('RAW') === 10, `(found ${count('RAW')})`);
    check('undo result shown under the Undo bar',
      (await visible('history-status')) && (await text('history-status')).includes('restored'));

    // How the "working" state looks (display only; nothing runs)
    await js(`setStatus('cleanup-status', 'working', [t('status-working')]); document.getElementById('btn-analyze-cleanup').classList.add('is-working'); document.getElementById('btn-analyze-cleanup').disabled = true; document.getElementById('cleanup-status').scrollIntoView()`);
    await sleep(200);
    await shot('08-working-state');
    await js(`clearStatus('cleanup-status'); document.getElementById('btn-analyze-cleanup').classList.remove('is-working'); updateUI(); window.scrollTo(0, 0)`);

    // Polish UI renders
    await js('document.getElementById("btn-lang-toggle").click()');
    await sleep(300);
    await shot('07-polish');
    check('Polish UI', (await text('btn-analyze-cleanup')).includes('osierocone'));

    // The bug-report link must go to the external browser, not load inside the app window.
    const urlBefore = wc.getURL();
    await js('document.querySelector("a[data-i18n=footer-bug]").click()');
    await sleep(600);
    check('bug link opens in the external browser, app window unchanged',
      opened.some(u => u.startsWith('https://github.com/kacperrogosz/orphan-raw-cleaner/issues')) &&
      wc.getURL() === urlBefore && BrowserWindow.getAllWindows().length === 1, JSON.stringify(opened));

    // No process of the app listens on any network port (the old version ran a web server).
    const pids = new Set(app.getAppMetrics().map(m => String(m.pid)));
    const netstat = require('child_process').execSync('netstat -ano -p TCP', { encoding: 'utf8' });
    const listening = netstat.split(/\r?\n/).filter(l => /LISTENING/.test(l) && pids.has(l.trim().split(/\s+/).pop()));
    check('no listening network ports', listening.length === 0, listening.join(' | '));
  } catch (err) {
    check('no unexpected error', false, err.stack);
  }

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  console.log('PID', process.pid);
  // Keep running a few seconds so the port check can run, then exit.
  setTimeout(() => app.exit(failed ? 1 : 0), Number(process.env.E2E_HOLD_MS || 0));
});
