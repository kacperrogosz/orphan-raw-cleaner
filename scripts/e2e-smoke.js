'use strict';

/**
 * End-to-end smoke test: starts the real app window and clicks through the whole workflow.
 *   npx electron scripts/e2e-smoke.js <new, empty session folder> <screenshot folder>
 * The test builds its own tiny fake session in that folder (10 JPG + RAW pairs, 5 of them in a
 * subfolder; a few bytes each, no images). It refuses a folder that already contains anything,
 * so it can never touch real photos. The folder must be outside AppData (the folder guard refuses AppData).
 */

const { app, BrowserWindow, shell, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');

const [sessionDir, shotDir] = process.argv.slice(-2).map(p => path.resolve(p));
fs.mkdirSync(shotDir, { recursive: true });

// Build the fake session: DSC0001-0005 in the folder itself, DSC0006-0010 in "card2".
// Each pair gets its own modified time, one minute apart, so they sort and pair by time like real shots.
if (fs.existsSync(sessionDir) && fs.readdirSync(sessionDir).length > 0) {
  console.error(`Refusing: ${sessionDir} is not empty. Give a new, empty throwaway folder.`);
  process.exit(2);
}
fs.mkdirSync(path.join(sessionDir, 'card2'), { recursive: true });
const t0 = new Date('2026-06-14T12:00:00').getTime();
for (let i = 1; i <= 10; i++) {
  const name = 'DSC' + String(i).padStart(4, '0');
  const dir = i <= 5 ? sessionDir : path.join(sessionDir, 'card2');
  for (const ext of ['.JPG', '.ARW']) {
    const f = path.join(dir, name + ext);
    fs.writeFileSync(f, `Fake ${ext.slice(1)} file for the e2e test, shot ${i}`);
    const t = new Date(t0 + i * 60000);
    fs.utimesSync(f, t, t);
  }
}

// Two more fake folders next to it (wrong-folder checks, SAFETY_CHECKLIST A13):
//   <session>-projects: 12 "projects" with documents and a photo each -> warning + "I'm sure" tick
//   <session>-code:     a software project (.git)                     -> refused outright
const projectsDir = sessionDir + '-projects';
const codeDir = sessionDir + '-code';
for (const d of [projectsDir, codeDir]) {
  if (fs.existsSync(d)) { console.error(`Refusing: ${d} already exists.`); process.exit(2); }
}
for (let p = 1; p <= 12; p++) {
  const d = path.join(projectsDir, `Project ${p}`);
  fs.mkdirSync(d, { recursive: true });
  for (const f of ['report.docx', 'budget.xlsx', 'notes.pdf', 'photo.jpg']) fs.writeFileSync(path.join(d, f), `Fake file for the e2e test (${f})`);
}
fs.mkdirSync(path.join(codeDir, 'app', '.git'), { recursive: true });
fs.writeFileSync(path.join(codeDir, 'photo.jpg'), 'Fake JPG for the e2e test');
const removeExtraFolders = () => { for (const d of [projectsDir, codeDir]) fs.rmSync(d, { recursive: true, force: true }); };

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
  // capturePage sometimes fails at random (UnknownVizError). Screenshots are not checks: retry, then skip.
  const shot = async name => {
    for (let i = 0; i < 3; i++) {
      // The first capture can return the previous frame: capture once, wait, then keep the second.
      try { await wc.capturePage(); await sleep(300); fs.writeFileSync(path.join(shotDir, name + '.png'), (await wc.capturePage()).toPNG()); return; } catch (e) { await sleep(500); }
    }
    console.log(`(screenshot ${name} skipped: capturePage failed)`);
  };
  const waitIdle = async () => { for (let i = 0; i < 100 && await js('return document.body.style.cursor === "progress"'); i++) await sleep(100); await sleep(200); };
  const click = async id => { await js(`document.getElementById(${JSON.stringify(id)}).click()`); await sleep(300); await waitIdle(); };
  const confirmOk = async () => { await sleep(300); await js('document.getElementById("btn-confirm-ok").click()'); await sleep(400); await waitIdle(); };
  const text = id => js(`return document.getElementById(${JSON.stringify(id)}).textContent`);
  const visible = id => js(`return document.getElementById(${JSON.stringify(id)}).style.display !== 'none'`);
  const count = (...p) => fs.existsSync(path.join(sessionDir, ...p)) ? fs.readdirSync(path.join(sessionDir, ...p)).filter(f => fs.statSync(path.join(sessionDir, ...p, f)).isFile()).length : 0;

  // The test runs in the app's real profile: remember the user's language/theme and put them back at the end.
  let saved = null;
  try {
    saved = await js('return [localStorage.getItem("lang"), localStorage.getItem("theme")]');
    await js('localStorage.setItem("lang","en"); localStorage.setItem("theme","light")');
    await wc.reload();
    await sleep(1200);
    await shot('01-start');
    const shown = sel => js(`const n = document.querySelector(${JSON.stringify(sel)}); return !!n && n.offsetParent !== null`);
    check('first screen: steps hidden until a folder is chosen', !(await shown('#card-cleanup')) && !(await shown('.console-card')));

    // Guard: a drive root is refused
    await js('document.getElementById("folder-path").value = "C:\\\\"');
    await click('btn-verify-path');
    check('drive root refused', !(await visible('path-verified-badge')));
    check('folder error shown under the folder box (not only in the log)',
      (await visible('folder-status')) && (await text('folder-status')).includes('whole drive'));
    await shot('01b-folder-error');

    // Wrong folder (A13): a software project is refused outright
    await js(`document.getElementById("folder-path").value = ${JSON.stringify(codeDir)}`);
    await click('btn-verify-path');
    check('code folder refused', !(await visible('path-verified-badge')) && (await text('folder-status')).includes('program code'));

    // Wrong folder (A13): many projects with documents -> big warning, steps locked until "I'm sure"
    await js(`document.getElementById("folder-path").value = ${JSON.stringify(projectsDir)}`);
    await click('btn-verify-path');
    const stepButtonsDisabled = () => js('return ["btn-analyze-rename","btn-analyze-split","btn-analyze-cleanup"].every(id => document.getElementById(id).disabled)');
    check('projects folder: red "not one shoot" warning shown', (await visible('folder-survey')) &&
      (await text('survey-reasons')).includes('12 subfolders') && (await text('survey-reasons')).includes('not photos or videos'));
    check('projects folder: step buttons locked and no "Folder OK" until "I\'m sure" is ticked', (await stepButtonsDisabled()) && !(await visible('path-verified-badge')));
    check('projects folder: "Gather from subfolders" is off by default', !(await js('return document.getElementById("rename-merge").checked')));
    const sneak = await js(`return await window.api.analyzeRename(${JSON.stringify(projectsDir)})`);
    check('projects folder: the app itself refuses to work there before the tick', !sneak.ok && sneak.code === 'FOLDER_NOT_CONFIRMED', JSON.stringify(sneak));
    await shot('01c-not-one-shoot');
    await js('const b = document.getElementById("survey-sure"); b.checked = true; b.dispatchEvent(new Event("change"))');
    await sleep(300); await waitIdle();
    check('projects folder: ticking "I\'m sure" unlocks the steps', !(await stepButtonsDisabled()));
    await js('const b = document.getElementById("survey-sure"); b.checked = false; b.dispatchEvent(new Event("change"))');
    await sleep(300); await waitIdle();
    const sneak2 = await js(`return await window.api.analyzeRename(${JSON.stringify(projectsDir)})`);
    check('projects folder: unticking locks them again (window and app)', (await stepButtonsDisabled()) && sneak2.code === 'FOLDER_NOT_CONFIRMED');

    await js(`document.getElementById("folder-path").value = ${JSON.stringify(sessionDir)}`);
    await click('btn-verify-path');
    check('session folder accepted', await visible('path-verified-badge'));
    check('a normal shoot gets no warning, and "Gather" stays on', !(await visible('folder-survey')) && (await js('return document.getElementById("rename-merge").checked')));
    check('folder error cleared after a good folder', !(await visible('folder-status')));
    check('steps and History shown once the folder is accepted', (await shown('#card-cleanup')) && (await shown('.console-card')));
    check('U20: loose photos -> step 2 offers Analyze, no "Already split"', (await shown('#btn-analyze-split')) && !(await visible('split-already')));
    check('culling row shown between steps 2 and 3', (await shown('.cull-step')) && (await js('return document.querySelector(".cull-hint").textContent')).includes('JPG folder'));
    check('rename options folded until "Set up"', !(await shown('#rename-prefix')));
    await click('btn-rename-setup');
    check('rename options open after "Set up"', await shown('#rename-prefix'));
    check('History: empty folder says "No changes"', (await text('history-list')).includes('No changes'));

    // A19: without "Gather", Rename only touches photos directly in this folder; card2 is left alone and named.
    await js('const g = document.getElementById("rename-merge"); g.checked = false; g.dispatchEvent(new Event("change"))');
    await click('btn-analyze-rename');
    check('A19: without Gather, rename analysis counts only the 5 shots in this folder', (await text('rename-total-groups')) === '5');
    check('A19: the notice says the 10 photos in "card2" are left as they are and how to include them',
      (await text('rename-notices')).includes('10 photos in subfolders (card2) are left as they are') && (await text('rename-notices')).includes('Gather'));
    // L21: "Hide" folds the whole Rename step (options, counts, list); "Show" brings it back unchanged.
    check('L21: Rename with results: the button says "Hide"', (await text('btn-rename-setup')) === 'Hide');
    await click('btn-rename-setup');
    check('L21: "Hide" folds the whole Rename step, results included, and the button says "Show"',
      !(await shown('#rename-prefix')) && !(await shown('#rename-results')) && !(await shown('#rename-notices')) && (await text('btn-rename-setup')) === 'Show');
    await click('btn-rename-setup');
    check('L21: "Show" brings options and results back', (await shown('#rename-prefix')) && (await shown('#rename-results')) && (await text('rename-total-groups')) === '5');
    await js('const g = document.getElementById("rename-merge"); g.checked = true; g.dispatchEvent(new Event("change"))');
    await sleep(200);
    check('A19: changing Gather clears the old analysis', !(await visible('rename-results')) && !(await visible('btn-execute-rename')));

    // Step 1: rename & merge
    await click('btn-analyze-rename');
    check('rename analysis: 10 shots', (await text('rename-total-groups')) === '10');
    const reviewRows = kind => js(`return document.querySelectorAll('#${kind}-review input[type=checkbox]').length`);
    const reviewCount = kind => js(`return document.querySelector('#${kind}-review .review-count').textContent`);
    check('rename: review list shows the 10 shots, all ticked', (await reviewRows('rename')) === 10 && (await reviewCount('rename')) === '10 of 10 ticked');
    await js('const p=document.getElementById("rename-prefix"); p.value="Test"; p.dispatchEvent(new Event("input"))');
    await click('btn-execute-rename');
    await shot('02-rename-confirm');
    check('rename confirm dialog shown', await visible('confirm-modal'));
    check('rename confirm button is not red (red is for Cleanup only)', await js('return !document.getElementById("btn-confirm-ok").classList.contains("btn-danger")'));
    check('confirm dialog: focus starts on Cancel', (await js('return document.activeElement.id')) === 'btn-confirm-cancel');
    check('rename confirm with Gather names the chosen folder', (await text('confirm-body')).includes(`"${path.basename(sessionDir)}"`), await text('confirm-body'));
    await confirmOk();
    check('rename: 20 files in main folder', count() === 20, `(found ${count()})`);
    check('undo bar shown after rename', await visible('history-bar'));
    const historyItems = () => js('return document.querySelectorAll("#history-list .history-item").length');
    check('History lists the Rename as Done', (await historyItems()) === 1 && (await text('history-list')).includes('Rename') && (await text('history-list')).includes('Done'));
    await js('document.querySelector("#history-list .history-item .link-btn").click()');
    await sleep(400);
    check('History: "Show files" lists the 20 renamed files, before and after',
      (await js('return document.querySelectorAll("#history-list .history-table tr").length')) === 21 &&
      (await text('history-list')).includes('card2/DSC0006.JPG') && (await text('history-list')).includes('Test_6'));
    check('History: no empty "Note" column when no file needs a note',
      (await js('return document.querySelectorAll("#history-list .history-table th").length')) === 2);
    await js('document.getElementById("history-card").scrollIntoView({ block: "center" })');
    await sleep(300);
    await shot('02a-history-files');

    // Step 2: split
    await click('btn-analyze-split');
    // U21: the "Files to move" total follows the ticks (one shot = JPG + RAW unticked, then ticked again)
    const splitTotal = () => js('return document.getElementById("split-total-count").textContent');
    await js('document.querySelector("#split-review input[type=checkbox]").click()');
    await sleep(200);
    const totalUnticked = await splitTotal();
    await js('document.querySelector("#split-review [data-review=all]").click()');
    await sleep(200);
    const totalAll = await splitTotal();
    check('split: "Files to move" says "18 of 20" with one shot unticked, "20" when all are ticked',
      totalUnticked === '18 of 20' && totalAll === '20', `(${totalUnticked} / ${totalAll})`);
    await click('btn-execute-split');
    await confirmOk();
    check('split: 10 JPG + 10 RAW', count('JPG') === 10 && count('RAW') === 10, `(JPG ${count('JPG')}, RAW ${count('RAW')})`);
    check('split result + "cull next" shown in the card',
      (await visible('split-status')) && (await text('split-status')).includes('photo viewer'));
    check('U20: after Split, step 2 says "Already split" (JPG · RAW) instead of Analyze',
      (await visible('split-already')) && !(await shown('#btn-analyze-split')) && (await text('split-already-detail')).includes('JPG · RAW'));
    await js('document.getElementById("card-split").scrollIntoView({ block: "center" })');
    await sleep(500);
    await shot('02b-after-split');

    // Cull: the "photographer" deletes 3 JPGs
    for (const n of [2, 5, 9]) fs.rmSync(path.join(sessionDir, 'JPG', `Test_${n}.jpg`));

    // Step 3: cleanup
    await click('btn-analyze-cleanup');
    await shot('03-cleanup-analysis');
    check('cleanup finds 3 orphans', (await text('cleanup-orphaned-count')) === '3');
    // L21: a step with results can be folded to its header and opened again.
    check('L21: Clean up with results offers "Hide results"; Split without results offers none',
      (await shown('#btn-fold-cleanup')) && (await text('btn-fold-cleanup')) === 'Hide results' && !(await shown('#btn-fold-split')));
    await click('btn-fold-cleanup');
    check('L21: "Hide results" folds Clean up to its header', !(await shown('#cleanup-results')) && !(await shown('#cleanup-review')) &&
      (await shown('#btn-analyze-cleanup')) && (await text('btn-fold-cleanup')) === 'Show results');
    await shot('03a-cleanup-folded');
    await click('btn-fold-cleanup');
    check('L21: "Show results" opens it again with the same results', (await shown('#cleanup-results')) && (await reviewRows('cleanup')) === 3);
    check('after finding orphans, red "Move" is the only strong button', await js('const f = document.getElementById("btn-analyze-cleanup"); return f.classList.contains("btn-secondary") && !f.classList.contains("btn-primary")'));
    // Review list: untick all -> "Move" locked; tick all -> unlocked; untick one -> the dialog counts 2
    check('cleanup: review list shows the 3 orphans, all ticked', (await reviewRows('cleanup')) === 3 && (await reviewCount('cleanup')) === '3 of 3 ticked');
    await js('document.querySelector("#cleanup-review [data-review=none]").click()');
    await sleep(200);
    check('cleanup: nothing ticked -> "Move" is locked and a note says why',
      (await js('return document.getElementById("btn-execute-cleanup").disabled')) && (await js('return document.querySelector("#cleanup-review .review-nothing").style.display !== "none"')));
    await js('document.querySelector("#cleanup-review [data-review=all]").click()');
    await sleep(200);
    check('cleanup: tick all -> "Move" unlocked', !(await js('return document.getElementById("btn-execute-cleanup").disabled')));
    await js('document.querySelector("#cleanup-review input[type=checkbox]").click()');
    await sleep(200);
    await shot('03b-cleanup-review-unticked');
    await click('btn-execute-cleanup');
    check('cleanup: one unticked -> the dialog moves 2 files and says 1 stays',
      (await js('return document.getElementById("btn-confirm-ok").textContent')) === 'Move 2 files' &&
      (await text('confirm-body')).includes('1 unticked RAW file stays where it is') &&
      (await text('confirm-body')).includes('2 of the 3 RAW files without a JPG/HEIF') &&
      (await js('return document.querySelectorAll("#confirm-body .file-list li").length')) === 2);
    await js('document.getElementById("btn-confirm-cancel").click()');
    await sleep(300);
    await js('document.querySelector("#cleanup-review [data-review=all]").click()');
    await sleep(200);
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
      fs.existsSync(path.join(trash, batch, 'history.csv')));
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
      (await visible('history-status')) && (await text('history-status')).includes('3 files are back in their original places'));
    check('History: 3 steps, the Clean up now marked Undone', (await historyItems()) === 3 &&
      (await js('return document.querySelector("#history-list .history-item .history-badge").textContent')) === 'Undone');

    // L24: a step whose history file was deleted by hand. Undo says what happened (not "out of date"),
    // moves nothing, and the window names the step folder and shows which step Undo would reverse next.
    await click('btn-analyze-cleanup');
    await click('btn-execute-cleanup');
    await confirmOk();
    const lostBatch = fs.readdirSync(trash).find(n => n.startsWith('cleanup_') && n !== batch);
    check('L24 setup: a second Clean up moved the 3 RAWs again', !!lostBatch && count('RAW') === 7);
    fs.rmSync(path.join(trash, lostBatch, 'history.json'));
    await click('btn-undo');
    await confirmOk();
    check('L24: Undo of a step whose history file is gone says so, moves nothing, and shows the next step',
      count('RAW') === 7 && count('_OrphanRawCleaner_Trash', lostBatch, 'RAW') === 3 &&
      (await text('history-status')).includes('history file of that step') && (await text('history-status')).includes('reverse next') &&
      (await text('history-text')).includes('Split'), await text('history-status'));
    check('L24: the window names the step folder without a history file and the files still in it',
      (await visible('lost-records')) && (await text('lost-records')).includes(lostBatch) && (await text('lost-records')).includes('Files still in there: 3'), await text('lost-records'));
    await shot('06a-lost-history');
    // Put the folder back as it was for the rest of the test.
    for (const f of fs.readdirSync(path.join(trash, lostBatch, 'RAW'))) fs.renameSync(path.join(trash, lostBatch, 'RAW', f), path.join(sessionDir, 'RAW', f));
    fs.rmSync(path.join(trash, lostBatch), { recursive: true });

    // A19: a folder inside this shoot (which now has a history) is locked, with a button to open the shoot.
    fs.mkdirSync(path.join(sessionDir, 'Day9'));
    fs.writeFileSync(path.join(sessionDir, 'Day9', 'X_1.JPG'), 'Fake JPG file for the e2e test');
    await js(`document.getElementById("folder-path").value = ${JSON.stringify(path.join(sessionDir, 'Day9'))}`);
    await click('btn-verify-path');
    check('A19: a folder inside a shoot with a history: red box, steps locked, "Open" button names the shoot',
      (await visible('folder-nesting')) && (await stepButtonsDisabled()) && !(await visible('path-verified-badge')) &&
      (await visible('btn-open-outer')) && (await text('btn-open-outer')).includes(sessionDir));
    const sneak3 = await js(`return await window.api.analyzeRename(${JSON.stringify(path.join(sessionDir, 'Day9'))}, false)`);
    check('A19: the app itself refuses to work there', !sneak3.ok && sneak3.code === 'FOLDER_INSIDE_SESSION', JSON.stringify(sneak3));
    await js('document.getElementById("folder-nesting").scrollIntoView({ block: "center" })');
    await sleep(200);
    await shot('06b-nested-folder');
    check('another folder starts clean: Rename prefix emptied, Rename options folded',
      (await js('return document.getElementById("rename-prefix").value')) === '' && (await js('return document.getElementById("card-rename").classList.contains("folded")')));
    await click('btn-open-outer');
    check('A19: "Open" switches to the shoot folder, which works normally',
      (await js('return document.getElementById("folder-path").value')) === sessionDir && (await visible('path-verified-badge')) && !(await visible('folder-nesting')));
    fs.rmSync(path.join(sessionDir, 'Day9'), { recursive: true });

    // U19: folders split by hand with other names. Nothing is moved here (the dialog is cancelled).
    fs.renameSync(path.join(sessionDir, 'JPG'), path.join(sessionDir, 'JPEG'));
    fs.renameSync(path.join(sessionDir, 'RAW'), path.join(sessionDir, 'NEF'));
    fs.mkdirSync(path.join(sessionDir, 'Old RAWs'));
    fs.writeFileSync(path.join(sessionDir, 'Old RAWs', 'OLD_1.NEF'), 'Fake NEF file for the e2e test');
    const reCheck = async () => { await js('document.getElementById("folder-path").value = ' + JSON.stringify(sessionDir)); await click('btn-verify-path'); };
    await reCheck();
    check('U20: two RAW-only folders -> not "already split", Analyze offered', !(await visible('split-already')) && (await shown('#btn-analyze-split')));
    await click('btn-analyze-cleanup');
    check('U19: unclear folders -> step 3 asks which folders, nothing found yet',
      (await shown('#cleanup-folder-pick')) && !(await visible('cleanup-results')) && !(await visible('btn-execute-cleanup')));
    check('U19: the picker lists the subfolders and suggests the JPG folder',
      (await js('return [...document.querySelectorAll("#pick-raw option")].map(o => o.value).join("|")')) === '|JPEG|NEF|Old RAWs' &&
      (await js('return document.getElementById("pick-jpg").value')) === 'JPEG' &&
      (await js('return document.getElementById("btn-pick-folders").disabled')));
    await js('const s = document.getElementById("pick-raw"); s.value = "NEF"; s.dispatchEvent(new Event("change"))');
    await js('document.getElementById("cleanup-folder-pick").scrollIntoView({ block: "center" })');
    await sleep(200);
    await shot('03c-folder-picker');
    await click('btn-pick-folders');
    check('U19: after picking JPEG + NEF, 3 orphans are found and the folders are named',
      (await text('cleanup-orphaned-count')) === '3' && (await text('cleanup-notices')).includes('RAW in "NEF"'));
    await click('btn-execute-cleanup');
    check('U19: the confirm dialog names the RAW folder', (await text('confirm-body')).includes('RAW folder: "NEF"'));
    await js('document.getElementById("btn-confirm-cancel").click()');
    await sleep(300);
    check('U19: cancel changes nothing', count('NEF') === 10 && count('Old RAWs') === 1);
    fs.rmSync(path.join(sessionDir, 'Old RAWs'), { recursive: true });
    await reCheck();
    check('U20: hand-named folders count as split ("JPEG · NEF")', (await visible('split-already')) && (await text('split-already-detail')).includes('JPEG · NEF'));
    await click('btn-analyze-cleanup');
    check('U19: one RAW-only folder -> found automatically, no picker, folders named',
      !(await shown('#cleanup-folder-pick')) && (await text('cleanup-orphaned-count')) === '3' && (await text('cleanup-notices')).includes('JPG/HEIF in "JPEG"'));
    await js('document.getElementById("cleanup-notices").scrollIntoView({ block: "center" })');
    await sleep(200);
    await shot('03d-folders-found');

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
    check('language switch clears old-language messages', !(await visible('history-status')) && !(await visible('cleanup-status')));
    check('language button names the other language', (await text('btn-lang-toggle')) === 'English');

    // "Report a bug" opens a small window with two choices; each goes to the external browser / mail app.
    const urlBefore = wc.getURL();
    await js('document.getElementById("btn-report").click()');
    await sleep(300);
    check('"Report a bug" opens a window with email and GitHub', (await visible('report-modal')) &&
      (await text('report-email')) === 'Otwórz program pocztowy' && (await text('report-github')) === 'Zgłoś na GitHubie');
    check('bug report window shows the address and the app version to copy',
      (await text('report-address')) === 'hello.krogosz@gmail.com' && (await text('report-version')) === app.getVersion(), await text('report-version') + ' / ' + app.getVersion());
    await clipboard.writeText('');
    await js('document.getElementById("btn-copy-email").click()');
    await sleep(300);
    const clip1 = await clipboard.readText();
    check('bug report: Copy puts the address on the clipboard', clip1 === 'hello.krogosz@gmail.com', clip1);
    await js('document.getElementById("btn-copy-version").click()');
    await sleep(300);
    const clip2 = await clipboard.readText();
    check('bug report: Copy puts the app version on the clipboard', clip2 === 'Orphan Raw Cleaner ' + app.getVersion(), clip2);
    await shot('09-report-choice');
    await js('document.getElementById("report-github").click()');
    await sleep(600);
    check('bug report: GitHub opens in the external browser, app window unchanged, the small window closes',
      opened.some(u => u.startsWith('https://github.com/kacperrogosz/orphan-raw-cleaner/issues')) && !(await visible('report-modal')) &&
      wc.getURL() === urlBefore && BrowserWindow.getAllWindows().length === 1, JSON.stringify(opened));
    const mailsBefore = opened.filter(u => u === 'mailto:hello.krogosz@gmail.com').length;
    await js('document.getElementById("btn-report").click()');
    await sleep(300);
    await js('document.getElementById("report-email").click()');
    await sleep(600);
    check('bug report: "Open email program" opens the mail app with the project address',
      opened.filter(u => u === 'mailto:hello.krogosz@gmail.com').length === mailsBefore + 1 && wc.getURL() === urlBefore, JSON.stringify(opened));

    // "How it works" under step 3 opens About at the Clean up section; the footer About opens at the top.
    await js('document.querySelector(".how-link[data-section=cleanup]").click()');
    await sleep(400);
    const aboutPos = await js(`return (() => { const b = document.getElementById('modal-body-content'); const s = document.getElementById('about-cleanup');
      const top = s.getBoundingClientRect().top - b.getBoundingClientRect().top; return { scroll: b.scrollTop, top }; })()`);
    check('"How it works" (step 3) opens About at the Clean up section', (await visible('info-modal')) && aboutPos.scroll > 0 && aboutPos.top >= -5 && aboutPos.top < 80, JSON.stringify(aboutPos));
    await shot('09b-about-cleanup');
    await js('document.getElementById("btn-modal-close").click()');
    await js('document.getElementById("btn-about").click()');
    await sleep(300);
    check('footer About opens at the top', (await visible('info-modal')) && (await js('return document.getElementById("modal-body-content").scrollTop')) === 0);
    await js('document.getElementById("btn-modal-close").click()');

    // L20: "Check for updates" opens a small window (version + note); only its button opens the website
    // in the external browser (the app never goes online itself).
    const SITE = 'https://kacperrogosz.github.io/orphan-raw-cleaner/#download';
    const openedBefore = opened.length;
    await js('document.getElementById("btn-updates").click()');
    await sleep(300);
    check('"Check for updates" opens a window with the version and nothing opens in the browser yet',
      (await visible('updates-modal')) && (await text('updates-version')) === app.getVersion() &&
      (await text('updates-website')) === 'Otwórz stronę' && opened.length === openedBefore, await text('updates-version'));
    await shot('09c-updates');
    await js('document.getElementById("updates-website").click()');
    await sleep(600);
    check('updates window: "Open website" opens the website in the external browser, app window unchanged, the window closes',
      opened.includes(SITE) && !(await visible('updates-modal')) &&
      wc.getURL() === urlBefore && BrowserWindow.getAllWindows().length === 1, JSON.stringify(opened));
    check('About shows the Updates section with the website link (PL UI)', await js(
      'const b = document.getElementById("modal-body-content"); return b.textContent.includes("Aktualizacje") && b.textContent.includes("na stronie programu") && !!b.querySelector("a[href=\'' + SITE + '\']")'));
    // "Donate" only opens the author's Ko-fi page in the external browser; About has the same link under "Support".
    check('footer donate link is labelled in Polish (PL UI)', (await text('link-donate')) === 'Wesprzyj', await text('link-donate'));
    await js('document.getElementById("link-donate").click()');
    await sleep(600);
    check('donate link opens the Ko-fi page in the external browser, app window unchanged',
      opened.includes('https://ko-fi.com/kacperrogosz') &&
      wc.getURL() === urlBefore && BrowserWindow.getAllWindows().length === 1, JSON.stringify(opened));
    check('About shows the Support section with the Ko-fi donation link, no "tip" wording (PL UI)', await js(
      'const b = document.getElementById("modal-body-content"); return b.textContent.includes("Wsparcie") && b.textContent.includes("darowizną") && !b.textContent.includes("napiw") && !!b.querySelector("a[href=\'https://ko-fi.com/kacperrogosz\']")'));
    // The contact email (for people without GitHub) is listed in About and opens the mail app; other mailto links don't.
    check('About lists the project email (PL UI)', await js(
      'const b = document.getElementById("modal-body-content"); return b.textContent.includes("hello.krogosz@gmail.com") && !!b.querySelector("a[href=\'mailto:hello.krogosz@gmail.com\']")'));
    await js('document.querySelector("#modal-body-content a[href^=mailto]").click()');
    await sleep(600);
    check('email link opens the mail app, app window unchanged',
      opened.includes('mailto:hello.krogosz@gmail.com') &&
      wc.getURL() === urlBefore && BrowserWindow.getAllWindows().length === 1, JSON.stringify(opened));
    await js('const a = document.createElement("a"); a.href = "mailto:someone@example.com"; a.target = "_blank"; document.body.appendChild(a); a.click(); a.remove()');
    await sleep(400);
    check('any other mailto link is ignored', !opened.some(u => u.includes('example.com')), JSON.stringify(opened));

    // No process of the app listens on any network port (the old version ran a web server).
    const pids = new Set(app.getAppMetrics().map(m => String(m.pid)));
    const netstat = require('child_process').execSync('netstat -ano -p TCP', { encoding: 'utf8' });
    const listening = netstat.split(/\r?\n/).filter(l => /LISTENING/.test(l) && pids.has(l.trim().split(/\s+/).pop()));
    check('no listening network ports', listening.length === 0, listening.join(' | '));
  } catch (err) {
    check('no unexpected error', false, err.stack);
  }

  removeExtraFolders();
  if (saved) {
    await js(`const s = ${JSON.stringify(saved)}; ['lang', 'theme'].forEach((k, i) => s[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, s[i]))`).catch(() => {});
  }
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  console.log('PID', process.pid);
  // Keep running a few seconds so the port check can run, then exit.
  setTimeout(() => app.exit(failed ? 1 : 0), Number(process.env.E2E_HOLD_MS || 0));
});
