// STATE
let state = {
  folderPath: '',
  isPathVerified: false,
  splitAnalyzed: false,
  cleanupAnalyzed: false,
  renameAnalyzed: false,
  isServerConnected: true
};

// DOM ELEMENTS
const el = {
  folderPath: document.getElementById('folder-path'),
  btnSelectFolder: document.getElementById('btn-select-folder'),
  btnVerifyPath: document.getElementById('btn-verify-path'),
  pathVerifiedBadge: document.getElementById('path-verified-badge'),
  serverStatus: document.getElementById('server-status'),
  
  // Split
  btnAnalyzeSplit: document.getElementById('btn-analyze-split'),
  btnExecuteSplit: document.getElementById('btn-execute-split'),
  splitResults: document.getElementById('split-results'),
  splitJpgCount: document.getElementById('split-jpg-count'),
  splitArwCount: document.getElementById('split-arw-count'),
  splitTotalCount: document.getElementById('split-total-count'),
  
  // Cleanup
  btnAnalyzeCleanup: document.getElementById('btn-analyze-cleanup'),
  btnExecuteCleanup: document.getElementById('btn-execute-cleanup'),
  cleanupResults: document.getElementById('cleanup-results'),
  cleanupJpgCount: document.getElementById('cleanup-jpg-count'),
  cleanupArwCount: document.getElementById('cleanup-arw-count'),
  cleanupOrphanedCount: document.getElementById('cleanup-orphaned-count'),
  
  // Rename
  renamePrefix: document.getElementById('rename-prefix'),
  renameStart: document.getElementById('rename-start'),
  renameSort: document.getElementById('rename-sort'),
  renameMerge: document.getElementById('rename-merge'),
  btnAnalyzeRename: document.getElementById('btn-analyze-rename'),
  btnExecuteRename: document.getElementById('btn-execute-rename'),
  renameResults: document.getElementById('rename-results'),
  renamePairsCount: document.getElementById('rename-pairs-count'),
  renameSingleJpgCount: document.getElementById('rename-single-jpg-count'),
  renameSingleArwCount: document.getElementById('rename-single-arw-count'),
  renameTotalGroups: document.getElementById('rename-total-groups'),
  
  // Console
  consoleOutput: document.getElementById('console-output'),
  btnClearConsole: document.getElementById('btn-clear-console')
};

// TRANSLATIONS DICTIONARY
const BUG_REPORT_URL = 'https://github.com/kacperrogosz/orphan-raw-cleaner/issues';

const TRANSLATIONS = {
  pl: {
    'app-title-head': "Orphan Raw Cleaner",
    'app-subtitle': "Znajdź i bezpiecznie usuń pliki RAW, których JPG usunięto podczas selekcji",
    'protocol-warning': `⚠️ Uwaga! Strona została otwarta bezpośrednio z pliku. Uruchom aplikację Orphan Raw Cleaner zamiast otwierać plik index.html.`,
    'server-connected': "Połączono lokalnie",
    'server-disconnected': "Brak połączenia",
    'path-header': "Folder roboczy (jedna sesja zdjęciowa)",
    'path-verified': "Folder poprawny",
    'path-placeholder': "np. D:\\Zdjęcia\\2026-06-14_Ślub",
    'select-btn-text': "Wybierz...",
    'verify-btn-text': "Sprawdź",
    'path-help': "Wybierz folder jednej sesji zdjęciowej, a nie cały dysk ani całą bibliotekę zdjęć.",
    'rename-title': "Zmiana nazw i scalanie",
    'rename-desc': "Nadaje każdemu zdjęciu w tym folderze i jego podfolderach nową nazwę: Twój prefiks i numer (np. Ślub_1.jpg + Ślub_1.arw). Przydatne, gdy fotografujesz kilkoma aparatami lub na kilka kart i nazwy plików się powtarzają. Obsługiwane formaty RAW: ARW, CR2, CR3, NEF, RAF, RW2, ORF, DNG.",
    'rename-prefix-label': "Prefiks nazwy",
    'rename-prefix-placeholder': "np. Ślub",
    'rename-start-label': "Pierwszy numer",
    'rename-sort-label': "Kolejność numeracji",
    'sort-date': "Według czasu wykonania (EXIF lub data pliku)",
    'sort-name': "Według folderu i nazwy pliku",
    'rename-merge-check': "Przenieś wszystkie zdjęcia do folderu głównego (puste podfoldery trafią do folderu kosza)",
    'rename-analyze-btn': "1. Analizuj",
    'stat-pairs': "Pary JPG + RAW:",
    'stat-single-jpg': "Tylko JPG:",
    'stat-single-raw': "Tylko RAW:",
    'stat-total': "Zdjęcia do zmiany nazw:",
    'rename-exec-btn': "2. Zmień nazwy",
    'split-title': "Rozdziel JPG / RAW",
    'split-desc': "Przenosi pliki JPG do podfolderu JPG, a pliki RAW do podfolderu RAW. Przenoszone są tylko pliki leżące bezpośrednio w folderze roboczym.",
    'split-analyze-btn': "1. Analizuj",
    'stat-jpg': "Pliki JPG:",
    'stat-raw': "Pliki RAW:",
    'stat-split-total': "Razem:",
    'split-exec-btn': "2. Przenieś do folderów JPG i RAW",
    'cleanup-title': "Usuń osierocone RAW",
    'cleanup-desc': "Po selekcji (usunięciu nieudanych zdjęć z folderu JPG) program znajduje pliki RAW, które nie mają już JPG o tej samej nazwie. Nie są one kasowane, tylko przenoszone do folderu kosza wewnątrz folderu roboczego, więc można je przywrócić.",
    'cleanup-analyze-btn': "1. Znajdź osierocone RAW",
    'stat-active-jpg': "Zachowane JPG:",
    'stat-all-raw': "Pliki RAW:",
    'stat-orphaned': "Osierocone RAW (brak JPG):",
    'cleanup-exec-btn': "2. Przenieś osierocone RAW do folderu kosza",
    'console-title': "Dziennik operacji",
    'console-clear-btn': "Wyczyść",
    'console-default-line': "[System] Czekam na wybór folderu roboczego...",
    'footer-credit': "Darmowy program open source (licencja MIT)",
    'footer-about': "O programie",
    'footer-bug': "Zgłoś błąd",
    'modal-title': "O programie Orphan Raw Cleaner",
    'conn-modal-title': "Status serwera lokalnego",

    // System logs:
    'log-error-prefix': "Błąd",
    'log-theme-dark': "Przełączono na motyw ciemny.",
    'log-theme-light': "Przełączono na motyw jasny.",
    'log-lang-pl': "Przełączono język na polski.",
    'log-lang-en': "Language switched to English.",
    'log-console-cleared': "Wyczyszczono dziennik.",
    'log-protocol-warning': "⚠️ Strona została otwarta bezpośrednio z pliku i nie będzie działać. Uruchom aplikację Orphan Raw Cleaner.",
    'log-folder-select-open': "Otwieranie okna wyboru folderu...",
    'log-folder-select-cancel': "Anulowano wybór folderu.",
    'log-folder-select-success': "Wybrano folder: {path}",
    'log-folder-select-error': "Nie udało się otworzyć okna wyboru folderu.",
    'log-folder-verify-start': "Sprawdzanie folderu: \"{path}\"...",
    'log-folder-verify-success': "Folder poprawny: {path}",
    'log-folder-verify-file': "Ta ścieżka prowadzi do pliku, a nie do folderu.",
    'log-folder-verify-notfound': "Folder nie istnieje. Sprawdź, czy ścieżka jest poprawna.",
    'log-folder-verify-empty': "Wpisz ścieżkę folderu lub kliknij \"Wybierz...\".",
    'log-split-analyze-start': "Analiza plików do rozdzielenia...",
    'log-split-analyze-success': "Analiza zakończona. JPG: {jpgCount}, RAW: {rawCount}.",
    'log-split-analyze-empty': "W folderze roboczym nie ma plików JPG ani RAW do rozdzielenia.",
    'log-split-exec-start': "Przenoszenie plików do folderów JPG i RAW...",
    'log-split-exec-success': "Gotowe. Przeniesiono JPG: {jpgCount}, RAW: {rawCount}.",
    'log-split-exec-error': "Rozdzielanie zostało przerwane z powodu błędu.",
    'log-cleanup-analyze-start': "Szukanie osieroconych plików RAW...",
    'log-cleanup-analyze-success': "Analiza zakończona. Zachowane JPG: {jpgCount}, pliki RAW: {rawCount}, osierocone RAW: {orphanedCount}.",
    'log-cleanup-detected': "Osierocone RAW (zostaną przeniesione do folderu kosza)",
    'log-cleanup-analyze-empty': "Każdy plik RAW ma swój JPG. Nie ma nic do przeniesienia.",
    'log-cleanup-exec-start': "Przenoszenie osieroconych RAW do folderu kosza...",
    'log-cleanup-exec-success': "Przeniesiono {cleanedCount} plików RAW do folderu kosza.",
    'log-cleanup-exec-path': "Folder kosza: {path}",
    'log-cleanup-exec-error': "Przenoszenie zostało przerwane z powodu błędu.",
    'log-rename-analyze-start': "Analiza zdjęć do zmiany nazw...",
    'log-rename-analyze-success-total': "Znaleziono {totalGroups} zdjęć ({totalFiles} plików):",
    'log-rename-analyze-success-pairs': "- Pary JPG + RAW: {pairsCount}",
    'log-rename-analyze-success-jpg': "- Tylko JPG: {jpgCount}",
    'log-rename-analyze-success-raw': "- Tylko RAW: {rawCount}",
    'log-rename-analyze-empty': "Nie znaleziono plików JPG ani RAW w tym folderze ani w jego podfolderach.",
    'log-rename-prefix-required': "Wpisz prefiks nazwy, aby odblokować zmianę nazw.",
    'log-rename-exec-start': "Zmiana nazw (prefiks: {prefix}, od numeru: {startNumber}, kolejność: {sortOrder}, scalanie: {mergeFiles})...",
    'log-rename-exec-success': "Gotowe. Zmieniono nazwy {renamedCount} plików.",
    'log-rename-exec-error': "Zmiana nazw została przerwana z powodu błędu.",
    'log-app-loaded': "Orphan Raw Cleaner jest gotowy.",
    'log-app-welcome': "Zacznij od wybrania folderu jednej sesji zdjęciowej.",
    'shutting-down': "Wyłączanie...",
    'log-server-stopped': "Serwer został zatrzymany ręcznie."
  },
  en: {
    'app-title-head': "Orphan Raw Cleaner",
    'app-subtitle': "Find and safely remove RAW files whose JPGs you deleted while culling",
    'protocol-warning': `⚠️ Warning! This page was opened directly from a file. Start the Orphan Raw Cleaner app instead of opening index.html.`,
    'server-connected': "Connected locally",
    'server-disconnected': "Disconnected",
    'path-header': "Working folder (one photo session)",
    'path-verified': "Folder OK",
    'path-placeholder': "e.g. D:\\Photos\\2026-06-14_Wedding",
    'select-btn-text': "Browse...",
    'verify-btn-text': "Check",
    'path-help': "Choose the folder of a single photo session, not a whole drive or photo library.",
    'rename-title': "Rename & Merge",
    'rename-desc': "Gives every photo in this folder and its subfolders a new name: your prefix plus a number (e.g. Wedding_1.jpg + Wedding_1.arw). Useful when you shot with several cameras or cards and file names repeat. Supported RAW formats: ARW, CR2, CR3, NEF, RAF, RW2, ORF, DNG.",
    'rename-prefix-label': "Name prefix",
    'rename-prefix-placeholder': "e.g. Wedding",
    'rename-start-label': "First number",
    'rename-sort-label': "Numbering order",
    'sort-date': "By capture time (EXIF, or file date if missing)",
    'sort-name': "By folder and file name",
    'rename-merge-check': "Move all photos into the main folder (empty subfolders go to the trash folder)",
    'rename-analyze-btn': "1. Analyze",
    'stat-pairs': "JPG + RAW pairs:",
    'stat-single-jpg': "JPG only:",
    'stat-single-raw': "RAW only:",
    'stat-total': "Photos to rename:",
    'rename-exec-btn': "2. Rename files",
    'split-title': "Split JPG / RAW",
    'split-desc': "Moves JPG files into a JPG subfolder and RAW files into a RAW subfolder. Only files lying directly in the working folder are moved.",
    'split-analyze-btn': "1. Analyze",
    'stat-jpg': "JPG files:",
    'stat-raw': "RAW files:",
    'stat-split-total': "Total:",
    'split-exec-btn': "2. Move into JPG and RAW folders",
    'cleanup-title': "Clean Up Orphaned RAWs",
    'cleanup-desc': "After culling (deleting unwanted photos in the JPG folder), finds RAW files that no longer have a JPG with the same name. They are not deleted: they are moved to a trash folder inside your working folder, so you can restore them.",
    'cleanup-analyze-btn': "1. Find orphaned RAWs",
    'stat-active-jpg': "JPGs kept:",
    'stat-all-raw': "RAW files:",
    'stat-orphaned': "Orphaned RAWs (no JPG):",
    'cleanup-exec-btn': "2. Move orphaned RAWs to trash folder",
    'console-title': "Activity log",
    'console-clear-btn': "Clear",
    'console-default-line': "[System] Waiting for a working folder...",
    'footer-credit': "Free and open source (MIT License)",
    'footer-about': "About",
    'footer-bug': "Report a bug",
    'modal-title': "About Orphan Raw Cleaner",
    'conn-modal-title': "Local Server Status",

    // System logs:
    'log-error-prefix': "Error",
    'log-theme-dark': "Switched to dark theme.",
    'log-theme-light': "Switched to light theme.",
    'log-lang-pl': "Przełączono język na polski.",
    'log-lang-en': "Language switched to English.",
    'log-console-cleared': "Log cleared.",
    'log-protocol-warning': "⚠️ This page was opened directly from a file and will not work. Start the Orphan Raw Cleaner app.",
    'log-folder-select-open': "Opening folder picker...",
    'log-folder-select-cancel': "Folder selection cancelled.",
    'log-folder-select-success': "Folder selected: {path}",
    'log-folder-select-error': "Could not open the folder picker.",
    'log-folder-verify-start': "Checking folder: \"{path}\"...",
    'log-folder-verify-success': "Folder OK: {path}",
    'log-folder-verify-file': "This path points to a file, not a folder.",
    'log-folder-verify-notfound': "The folder does not exist. Check that the path is correct.",
    'log-folder-verify-empty': "Type a folder path or click \"Browse...\".",
    'log-split-analyze-start': "Analyzing files to split...",
    'log-split-analyze-success': "Analysis complete. JPG: {jpgCount}, RAW: {rawCount}.",
    'log-split-analyze-empty': "There are no JPG or RAW files in the working folder to split.",
    'log-split-exec-start': "Moving files into the JPG and RAW folders...",
    'log-split-exec-success': "Done. Moved JPG: {jpgCount}, RAW: {rawCount}.",
    'log-split-exec-error': "Splitting stopped because of an error.",
    'log-cleanup-analyze-start': "Looking for orphaned RAW files...",
    'log-cleanup-analyze-success': "Analysis complete. JPGs kept: {jpgCount}, RAW files: {rawCount}, orphaned RAWs: {orphanedCount}.",
    'log-cleanup-detected': "Orphaned RAWs (will be moved to the trash folder)",
    'log-cleanup-analyze-empty': "Every RAW file has its JPG. Nothing to move.",
    'log-cleanup-exec-start': "Moving orphaned RAWs to the trash folder...",
    'log-cleanup-exec-success': "Moved {cleanedCount} RAW files to the trash folder.",
    'log-cleanup-exec-path': "Trash folder: {path}",
    'log-cleanup-exec-error': "Moving stopped because of an error.",
    'log-rename-analyze-start': "Analyzing photos to rename...",
    'log-rename-analyze-success-total': "Found {totalGroups} photos ({totalFiles} files):",
    'log-rename-analyze-success-pairs': "- JPG + RAW pairs: {pairsCount}",
    'log-rename-analyze-success-jpg': "- JPG only: {jpgCount}",
    'log-rename-analyze-success-raw': "- RAW only: {rawCount}",
    'log-rename-analyze-empty': "No JPG or RAW files found in this folder or its subfolders.",
    'log-rename-prefix-required': "Type a name prefix to unlock renaming.",
    'log-rename-exec-start': "Renaming (prefix: {prefix}, first number: {startNumber}, order: {sortOrder}, merge: {mergeFiles})...",
    'log-rename-exec-success': "Done. Renamed {renamedCount} files.",
    'log-rename-exec-error': "Renaming stopped because of an error.",
    'log-app-loaded': "Orphan Raw Cleaner is ready.",
    'log-app-welcome': "Start by choosing the folder of one photo session.",
    'shutting-down': "Shutting down...",
    'log-server-stopped': "Server was stopped manually."
  }
};

// Language: saved choice, otherwise Polish for Polish Windows, English for everyone else
function getLang() {
  const saved = localStorage.getItem('lang');
  if (saved === 'pl' || saved === 'en') return saved;
  return (navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

// UTILITIES: CONSOLE LOGGING
function log(message, type = 'info') {
  const line = document.createElement('span');
  line.className = `console-line ${type}`;
  
  // Format current time as HH:MM:SS
  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0];
  
  line.textContent = `[${timeStr}] ${message}`;
  el.consoleOutput.appendChild(line);
  el.consoleOutput.scrollTop = el.consoleOutput.scrollHeight;
}

// Fetch global trash mode helper
function getGlobalTrashMode() {
  return 'local';
}

function clearConsole() {
  el.consoleOutput.innerHTML = '';
  log(t('log-console-cleared'), 'system');
}

// FETCH HELPER
async function apiCall(endpoint, body = {}) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
  } catch (err) {
    log(`${t('log-error-prefix')}: ${err.message}`, 'error');
    throw err;
  }
}

// STATE UPDATE HELPER
function updateUIState() {
  if (!state.isServerConnected) {
    el.btnSelectFolder.setAttribute('disabled', 'true');
    el.btnVerifyPath.setAttribute('disabled', 'true');
    el.pathVerifiedBadge.style.display = 'none';
    
    el.btnAnalyzeSplit.setAttribute('disabled', 'true');
    el.btnExecuteSplit.setAttribute('disabled', 'true');
    el.btnExecuteSplit.style.display = 'none';
    el.splitResults.style.display = 'none';
    
    el.btnAnalyzeCleanup.setAttribute('disabled', 'true');
    el.btnExecuteCleanup.setAttribute('disabled', 'true');
    el.btnExecuteCleanup.style.display = 'none';
    el.cleanupResults.style.display = 'none';
    
    el.btnAnalyzeRename.setAttribute('disabled', 'true');
    el.btnExecuteRename.setAttribute('disabled', 'true');
    el.btnExecuteRename.style.display = 'none';
    el.renameResults.style.display = 'none';
    return;
  }

  // Restore folder select and verify buttons
  el.btnSelectFolder.removeAttribute('disabled');
  el.btnVerifyPath.removeAttribute('disabled');

  if (state.isPathVerified) {
    el.pathVerifiedBadge.style.display = 'inline-block';
    
    el.btnAnalyzeSplit.removeAttribute('disabled');
    el.btnAnalyzeCleanup.removeAttribute('disabled');
    el.btnAnalyzeRename.removeAttribute('disabled');
  } else {
    el.pathVerifiedBadge.style.display = 'none';
    
    // Disable everything
    el.btnAnalyzeSplit.setAttribute('disabled', 'true');
    el.btnExecuteSplit.setAttribute('disabled', 'true');
    el.btnExecuteSplit.style.display = 'none';
    el.splitResults.style.display = 'none';
    
    el.btnAnalyzeCleanup.setAttribute('disabled', 'true');
    el.btnExecuteCleanup.setAttribute('disabled', 'true');
    el.btnExecuteCleanup.style.display = 'none';
    el.cleanupResults.style.display = 'none';
    
    el.btnAnalyzeRename.setAttribute('disabled', 'true');
    el.btnExecuteRename.setAttribute('disabled', 'true');
    el.btnExecuteRename.style.display = 'none';
    el.renameResults.style.display = 'none';
  }
}

// Protocol check warning
if (window.location.protocol === 'file:') {
  setTimeout(() => {
    const banner = document.getElementById('protocol-warning');
    if (banner) banner.style.display = 'block';
    log(t('log-protocol-warning'), 'error');
  }, 100);
}

// 0. SELECT FOLDER
async function selectFolder() {
  log(t('log-folder-select-open'), 'system');
  try {
    let data;
    if (window.electronAPI && typeof window.electronAPI.selectFolder === 'function') {
      data = await window.electronAPI.selectFolder();
    } else {
      data = await apiCall('/api/select-folder');
    }
    if (data.cancelled) {
      log(t('log-folder-select-cancel'), 'warning');
    } else if (data.folderPath) {
      el.folderPath.value = data.folderPath;
      log(t('log-folder-select-success', { path: data.folderPath }), 'success');
      await verifyPath();
    }
  } catch (e) {
    log(t('log-folder-select-error'), 'error');
  }
}

// 1. VERIFY FOLDER PATH
async function verifyPath() {
  const pathVal = el.folderPath.value.trim();
  if (!pathVal) {
    log(t('log-folder-verify-empty'), 'warning');
    return;
  }
  
  log(t('log-folder-verify-start', { path: pathVal }), 'system');
  
  try {
    const data = await apiCall('/api/verify-folder', { folderPath: pathVal });
    if (data.exists && data.isDirectory) {
      state.folderPath = data.resolvedPath;
      el.folderPath.value = data.resolvedPath; // update to resolved path
      state.isPathVerified = true;
      log(t('log-folder-verify-success', { path: data.resolvedPath }), 'success');
    } else if (data.exists) {
      state.isPathVerified = false;
      log(t('log-folder-verify-file'), 'warning');
    } else {
      state.isPathVerified = false;
      log(t('log-folder-verify-notfound'), 'error');
    }
  } catch (e) {
    state.isPathVerified = false;
  }
  updateUIState();
}

// 2. SPLIT PROCESS
async function analyzeSplit() {
  log(t('log-split-analyze-start'), 'system');
  try {
    const data = await apiCall('/api/analyze-split', { folderPath: state.folderPath });
    
    el.splitJpgCount.textContent = data.jpgCount;
    el.splitArwCount.textContent = data.arwCount;
    el.splitTotalCount.textContent = data.jpgCount + data.arwCount;
    el.splitResults.style.display = 'flex';
    
    const total = data.jpgCount + data.arwCount;
    log(t('log-split-analyze-success', { jpgCount: data.jpgCount, rawCount: data.arwCount }), 'info');
    
    if (total > 0) {
      el.btnExecuteSplit.removeAttribute('disabled');
      el.btnExecuteSplit.style.display = 'flex';
    } else {
      el.btnExecuteSplit.setAttribute('disabled', 'true');
      el.btnExecuteSplit.style.display = 'none';
      log(t('log-split-analyze-empty'), 'warning');
    }
  } catch (e) {}
}

async function executeSplit() {
  log(t('log-split-exec-start'), 'system');
  el.btnExecuteSplit.setAttribute('disabled', 'true');
  el.btnExecuteSplit.textContent = '...';
  
  try {
    const data = await apiCall('/api/execute-split', { folderPath: state.folderPath });
    
    // Print all log items from server
    if (data.log && data.log.length > 0) {
      data.log.forEach(msg => log(msg, 'info'));
    }
    
    log(t('log-split-exec-success', { jpgCount: data.movedJpg, rawCount: data.movedArw }), 'success');
    
    // Reset and refresh Split section
    el.btnExecuteSplit.style.display = 'none';
    el.splitResults.style.display = 'none';
    state.splitAnalyzed = false;
  } catch (e) {
    log(t('log-split-exec-error'), 'error');
  } finally {
    const activeLang = getLang();
    el.btnExecuteSplit.textContent = TRANSLATIONS[activeLang]['split-exec-btn'];
  }
}

// 3. CLEANUP PROCESS
async function analyzeCleanup() {
  log(t('log-cleanup-analyze-start'), 'system');
  try {
    const data = await apiCall('/api/analyze-cleanup', { folderPath: state.folderPath });
    
    if (!data.success) {
      log(data.error, 'warning');
      el.cleanupResults.style.display = 'none';
      el.btnExecuteCleanup.style.display = 'none';
      return;
    }
    
    el.cleanupJpgCount.textContent = data.jpgCount;
    el.cleanupArwCount.textContent = data.arwCount;
    el.cleanupOrphanedCount.textContent = data.orphanedArwCount;
    el.cleanupResults.style.display = 'flex';
    
    log(t('log-cleanup-analyze-success', { jpgCount: data.jpgCount, rawCount: data.arwCount, orphanedCount: data.orphanedArwCount }), 'info');
    
    if (data.orphanedArwCount > 0) {
      if (data.orphanedArwFiles && data.orphanedArwFiles.length > 0) {
        log(t('log-cleanup-detected') + `: ${data.orphanedArwFiles.join(', ')}`, 'warning');
      }
      el.btnExecuteCleanup.removeAttribute('disabled');
      el.btnExecuteCleanup.style.display = 'flex';
    } else {
      el.btnExecuteCleanup.setAttribute('disabled', 'true');
      el.btnExecuteCleanup.style.display = 'none';
      log(t('log-cleanup-analyze-empty'), 'success');
    }
  } catch (e) {}
}

async function executeCleanup() {
  const trashMode = getGlobalTrashMode();
  log(t('log-cleanup-exec-start', { trashMode }), 'system');
  el.btnExecuteCleanup.setAttribute('disabled', 'true');
  el.btnExecuteCleanup.textContent = '...';
  
  try {
    const data = await apiCall('/api/execute-cleanup', { 
      folderPath: state.folderPath,
      trashMode: trashMode
    });
    
    if (data.log && data.log.length > 0) {
      data.log.forEach(msg => log(msg, 'info'));
    }
    
    log(t('log-cleanup-exec-success', { cleanedCount: data.cleanedCount }), 'success');
    log(t('log-cleanup-exec-path', { path: data.recycleBinPath }), 'success');
    
    el.btnExecuteCleanup.style.display = 'none';
    el.cleanupResults.style.display = 'none';
  } catch (e) {
    log(t('log-cleanup-exec-error'), 'error');
  } finally {
    const activeLang = getLang();
    el.btnExecuteCleanup.textContent = TRANSLATIONS[activeLang]['cleanup-exec-btn'];
  }
}

// 4. RENAME PROCESS
async function analyzeRename() {
  log(t('log-rename-analyze-start'), 'system');
  try {
    const data = await apiCall('/api/analyze-rename', { folderPath: state.folderPath });
    
    el.renamePairsCount.textContent = data.pairsCount;
    el.renameSingleJpgCount.textContent = data.singleJpgCount;
    el.renameSingleArwCount.textContent = data.singleArwCount;
    el.renameTotalGroups.textContent = data.totalGroups;
    el.renameResults.style.display = 'flex';
    
    log(t('log-rename-analyze-success-total', { totalGroups: data.totalGroups, totalFiles: data.totalFiles }), 'info');
    log(t('log-rename-analyze-success-pairs', { pairsCount: data.pairsCount }), 'info');
    log(t('log-rename-analyze-success-jpg', { jpgCount: data.singleJpgCount }), 'info');
    log(t('log-rename-analyze-success-raw', { rawCount: data.singleArwCount }), 'info');
    
    const prefix = el.renamePrefix.value.trim();
    
    if (data.totalGroups > 0) {
      el.btnExecuteRename.style.display = 'flex';
      if (prefix) {
        el.btnExecuteRename.removeAttribute('disabled');
      } else {
        el.btnExecuteRename.setAttribute('disabled', 'true');
        log(t('log-rename-prefix-required'), 'warning');
      }
    } else {
      el.btnExecuteRename.setAttribute('disabled', 'true');
      el.btnExecuteRename.style.display = 'none';
      log(t('log-rename-analyze-empty'), 'warning');
    }
  } catch (e) {}
}

async function executeRename() {
  const prefix = el.renamePrefix.value.trim();
  const startNumber = parseInt(el.renameStart.value, 10) || 1;
  const sortOrder = el.renameSort.value;
  const mergeFiles = el.renameMerge.checked;
  const trashMode = getGlobalTrashMode();
  
  if (!prefix) {
    log(t('log-rename-prefix-required'), 'warning');
    return;
  }
  
  log(t('log-rename-exec-start', { prefix, startNumber, sortOrder, mergeFiles: mergeFiles ? 'true' : 'false', trashMode }), 'system');
  el.btnExecuteRename.setAttribute('disabled', 'true');
  el.btnExecuteRename.textContent = '...';
  
  try {
    const data = await apiCall('/api/execute-rename', {
      folderPath: state.folderPath,
      prefix,
      startNumber,
      sortOrder,
      mergeFiles,
      trashMode
    });
    
    if (data.log && data.log.length > 0) {
      data.log.forEach(msg => log(msg, 'info'));
    }
    
    log(t('log-rename-exec-success', { renamedCount: data.renamedCount }), 'success');
    
    el.btnExecuteRename.style.display = 'none';
    el.renameResults.style.display = 'none';
  } catch (e) {
    log(t('log-rename-exec-error'), 'error');
  } finally {
    const activeLang = getLang();
    el.btnExecuteRename.textContent = TRANSLATIONS[activeLang]['rename-exec-btn'];
  }
}

// TRANSLATION HELPER FUNCTIONS
function t(key, replacements = {}) {
  const lang = getLang();
  let message = TRANSLATIONS[lang] && TRANSLATIONS[lang][key] ? TRANSLATIONS[lang][key] : key;
  
  Object.keys(replacements).forEach(placeholder => {
    message = message.replace(`{${placeholder}}`, replacements[placeholder]);
  });
  
  return message;
}

function getConnectionModalContent(connected, lang) {
  if (lang === 'pl') {
    if (connected) {
      return `
        <div style="text-align: center; margin-bottom: 1.25rem;">
          <span style="display: inline-block; width: 48px; height: 48px; border-radius: 50%; background: rgba(16, 185, 129, 0.1); line-height: 48px; font-size: 24px; text-shadow: 0 0 10px rgba(16, 185, 129, 0.3);">🟢</span>
        </div>
        <p style="text-align: center; font-size: 1.1rem; font-weight: 600; color: var(--success); margin-bottom: 0.75rem;">Serwer działa poprawnie!</p>
        <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; text-align: center; margin-bottom: 1rem;">
          Aplikacja pomyślnie połączyła się z serwerem Node.js uruchomionym lokalnie na Twoim komputerze. Serwer śmiga, a wszystkie funkcjonalności (weryfikacja folderu, masowa zmiana nazw, podział JPG/RAW oraz czyszczenie) działają bez przeszkód.
        </p>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 0.6rem; border-top: 1px solid var(--border-color); padding-top: 1rem; margin-top: 1rem;">
          <button id="btn-shutdown-server" class="btn btn-danger" style="padding: 0.6rem 1.25rem; font-size: 0.85rem; border-radius: 8px; font-weight: 600; width: auto;">Wyłącz serwer lokalny</button>
          <span style="color: var(--text-muted); font-size: 0.75rem; text-align: center; line-height: 1.4; max-width: 400px; display: block; font-style: italic;">
            Uwaga: Nie ma konieczności robienia tego manualnie. Serwer automatycznie zakończy pracę w tle chwilę po zamknięciu karty przeglądarki, ale według uznania możesz go wyłączyć ręcznie teraz. Wyłączenie serwera potrwa maksymalnie kilka sekund i uniemożliwi dalsze działanie aplikacji (do ponownego uruchomienia przez run.bat).
          </span>
        </div>
      `;
    } else {
      return `
        <div style="text-align: center; margin-bottom: 1.25rem;">
          <span style="display: inline-block; width: 48px; height: 48px; border-radius: 50%; background: rgba(220, 38, 38, 0.1); line-height: 48px; font-size: 24px; text-shadow: 0 0 10px rgba(220, 38, 38, 0.3);">🔴</span>
        </div>
        <p style="text-align: center; font-size: 1.1rem; font-weight: 600; color: var(--danger); margin-bottom: 0.75rem;">Brak połączenia z serwerem lokalnym!</p>
        <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; margin-bottom: 0.75rem;">
          Serwer lokalny (Node.js) nie odpowiada. Prawdopodobne przyczyny i rozwiązania:
        </p>
        <ul style="padding-left: 1.2rem; color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; display: flex; flex-direction: column; gap: 0.4rem;">
          <li>Serwer został zatrzymany ręcznie (przyciskiem wyłączenia) lub wyłączył się automatycznie po okresie bezczynności / zamknięciu poprzedniej karty.</li>
          <li>Uruchom program ponownie, klikając dwukrotnie plik <strong>run.bat</strong> w katalogu głównym programu.</li>
          <li>Upewnij się, że proces Node.js nie został zablokowany przez zaporę sieciową lub system antywirusowy.</li>
        </ul>
      `;
    }
  } else {
    if (connected) {
      return `
        <div style="text-align: center; margin-bottom: 1.25rem;">
          <span style="display: inline-block; width: 48px; height: 48px; border-radius: 50%; background: rgba(16, 185, 129, 0.1); line-height: 48px; font-size: 24px; text-shadow: 0 0 10px rgba(16, 185, 129, 0.3);">🟢</span>
        </div>
        <p style="text-align: center; font-size: 1.1rem; font-weight: 600; color: var(--success); margin-bottom: 0.75rem;">Server is running correctly!</p>
        <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; text-align: center; margin-bottom: 1rem;">
          The application has successfully connected to the Node.js server running locally on your computer. The server is up and running, and all functionalities (folder verification, mass rename, JPG/RAW split, and sync/cleanup) are fully operational.
        </p>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 0.6rem; border-top: 1px solid var(--border-color); padding-top: 1rem; margin-top: 1rem;">
          <button id="btn-shutdown-server" class="btn btn-danger" style="padding: 0.6rem 1.25rem; font-size: 0.85rem; border-radius: 8px; font-weight: 600; width: auto;">Shut down local server</button>
          <span style="color: var(--text-muted); font-size: 0.75rem; text-align: center; line-height: 1.4; max-width: 400px; display: block; font-style: italic;">
            Note: There is no need to do this manually. The server automatically shuts down in the background shortly after you close the browser tab, but you can turn it off manually now if preferred. Shutting down the server takes up to a few seconds and will make the application stop working (requiring a restart via run.bat).
          </span>
        </div>
      `;
    } else {
      return `
        <div style="text-align: center; margin-bottom: 1.25rem;">
          <span style="display: inline-block; width: 48px; height: 48px; border-radius: 50%; background: rgba(220, 38, 38, 0.1); line-height: 48px; font-size: 24px; text-shadow: 0 0 10px rgba(220, 38, 38, 0.3);">🔴</span>
        </div>
        <p style="text-align: center; font-size: 1.1rem; font-weight: 600; color: var(--danger); margin-bottom: 0.75rem;">No connection to local server!</p>
        <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; margin-bottom: 0.75rem;">
          The local server (Node.js) is not responding. Possible causes and solutions:
        </p>
        <ul style="padding-left: 1.2rem; color: var(--text-muted); font-size: 0.9rem; line-height: 1.5; display: flex; flex-direction: column; gap: 0.4rem;">
          <li>The server was stopped manually (via the shutdown button) or shut down automatically due to inactivity / closing of a previous tab.</li>
          <li>Start the program again by double-clicking the <strong>run.bat</strong> file in the program folder.</li>
          <li>Ensure that Node.js has not been blocked by your firewall or antivirus software.</li>
        </ul>
      `;
    }
  }
}

function getAboutModalContent(lang) {
  if (lang === 'pl') {
    return `
      <h4>Do czego służy</h4>
      <p>Orphan Raw Cleaner pomaga fotografującym w formacie RAW + JPG. Selekcję robisz na lekkich plikach JPG, a program znajduje pliki RAW, których JPG usunięto, i odkłada je na bok. Obsługiwane formaty RAW: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus (ORF) i DNG.</p>

      <h4>Jak z niego korzystać</h4>
      <ol>
        <li><strong>Zmiana nazw i scalanie (krok 1, opcjonalny)</strong>: wybierz folder sesji. Program nada zdjęciom spójne nazwy z numerem, aby nazwy z różnych aparatów lub kart się nie powtarzały, i może zebrać je w jednym folderze.</li>
        <li><strong>Rozdziel JPG / RAW (krok 2)</strong>: pliki trafiają do podfolderów <code>JPG</code> i <code>RAW</code>.</li>
        <li><strong>Selekcja</strong>: otwórz folder <code>JPG</code> w dowolnej przeglądarce zdjęć i usuń nieudane ujęcia.</li>
        <li><strong>Usuń osierocone RAW (krok 3)</strong>: program znajdzie pliki RAW bez pasującego JPG i przeniesie je do folderu kosza.</li>
      </ol>

      <h4>Bezpieczeństwo Twoich zdjęć</h4>
      <ul>
        <li><strong>Nic nie jest kasowane</strong>: pliki RAW i puste foldery są przenoszone do folderu kosza wewnątrz folderu roboczego (<code>Recycle.Bin</code>), skąd można je przywrócić.</li>
        <li><strong>Najpierw analiza</strong>: każda operacja najpierw pokazuje, co zostanie zmienione, a dopiero potem to wykonuje.</li>
        <li><strong>Bez zbierania danych</strong>: program działa na Twoim komputerze, bez kont, bez telemetrii i bez wysyłania Twoich plików.</li>
        <li><strong>Otwarty kod</strong>: kod źródłowy jest publiczny na GitHubie, więc każdy może sprawdzić, jak działa.</li>
      </ul>
      <p>Zawsze miej kopię zapasową zdjęć, zanim użyjesz jakiegokolwiek programu, który przenosi pliki.</p>

      <h4>O autorze</h4>
      <p>Autor: Kacper Rogósz. Stworzyłem ten program na własny użytek, do porządkowania moich sesji zdjęciowych. Nie jestem zawodowym programistą. Program powstał przy pomocy asystentów AI do programowania. Udostępniam go za darmo z nadzieją, że przyda się innym fotografom. Program jest dostarczany „tak jak jest”, bez żadnej gwarancji (licencja MIT). Korzystasz z niego na własną odpowiedzialność.</p>

      <h4>Zgłaszanie błędów i pomysłów</h4>
      <p>Znalazłeś błąd lub masz pomysł? Zgłoś go na GitHubie: <a href="${BUG_REPORT_URL}" target="_blank" rel="noopener">github.com/kacperrogosz/orphan-raw-cleaner/issues</a></p>
    `;
  } else {
    return `
      <h4>What it does</h4>
      <p>Orphan Raw Cleaner helps photographers who shoot RAW + JPG. You cull using the lightweight JPGs, and the app finds the RAW files whose JPG you deleted and sets them aside. Supported RAW formats: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus (ORF) and DNG.</p>

      <h4>How to use it</h4>
      <ol>
        <li><strong>Rename &amp; Merge (step 1, optional)</strong>: choose your session folder. The app gives your photos consistent numbered names, so names from different cameras or cards never clash. It can also gather them into one folder.</li>
        <li><strong>Split JPG / RAW (step 2)</strong>: files are moved into <code>JPG</code> and <code>RAW</code> subfolders.</li>
        <li><strong>Cull</strong>: open the <code>JPG</code> folder in any photo viewer and delete the shots you don't want.</li>
        <li><strong>Clean Up Orphaned RAWs (step 3)</strong>: the app finds RAW files without a matching JPG and moves them to the trash folder.</li>
      </ol>

      <h4>Keeping your photos safe</h4>
      <ul>
        <li><strong>Nothing is deleted</strong>: RAW files and empty folders are moved to a trash folder inside your working folder (<code>Recycle.Bin</code>), where you can restore them from.</li>
        <li><strong>Analyze first</strong>: every operation first shows what it will change, and only then does it.</li>
        <li><strong>No data collection</strong>: the app runs on your computer, with no accounts, no telemetry and no uploading of your files.</li>
        <li><strong>Open source</strong>: the source code is public on GitHub, so anyone can check how it works.</li>
      </ul>
      <p>Always keep a backup of your photos before using any program that moves files.</p>

      <h4>About the author</h4>
      <p>Made by Kacper Rogósz. I built this tool for my own photo sessions. I'm not a professional programmer, and I made it with the help of AI coding assistants. I'm sharing it for free in the hope that it helps other photographers. The software is provided "as is", without warranty of any kind (MIT License). You use it at your own risk.</p>

      <h4>Bugs and ideas</h4>
      <p>Found a bug or have an idea? Report it on GitHub: <a href="${BUG_REPORT_URL}" target="_blank" rel="noopener">github.com/kacperrogosz/orphan-raw-cleaner/issues</a></p>
    `;
  }
}

function setLanguage(lang) {
  document.documentElement.lang = lang;
  
  // Update toggle button text
  const langToggle = document.getElementById('btn-lang-toggle');
  if (langToggle) {
    langToggle.textContent = lang === 'pl' ? 'EN' : 'PL';
  }
  
  // Translate HTML elements with data-i18n
  const elements = document.querySelectorAll('[data-i18n]');
  elements.forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
      el.innerHTML = TRANSLATIONS[lang][key];
    }
  });

  // Translate placeholders with data-i18n-placeholder
  const inputs = document.querySelectorAll('[data-i18n-placeholder]');
  inputs.forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
      el.setAttribute('placeholder', TRANSLATIONS[lang][key]);
    }
  });
  
  // Render Modal content
  const modalContent = document.getElementById('modal-body-content');
  if (modalContent) {
    modalContent.innerHTML = getAboutModalContent(lang);
  }
}

function initLanguage() {
  setLanguage(getLang());
  
  const langToggle = document.getElementById('btn-lang-toggle');
  if (langToggle) {
    langToggle.addEventListener('click', () => {
      const currentLang = getLang();
      const newLang = currentLang === 'pl' ? 'en' : 'pl';
      localStorage.setItem('lang', newLang);
      setLanguage(newLang);
      log(t(newLang === 'pl' ? 'log-lang-pl' : 'log-lang-en'), 'system');
    });
  }
}

// THEME SWITCHER LOGIC
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  const themeToggle = document.getElementById('btn-theme-toggle');
  const sunIcon = document.getElementById('theme-icon-sun');
  const moonIcon = document.getElementById('theme-icon-moon');
  
  if (!themeToggle || !sunIcon || !moonIcon) return;

  if (savedTheme === 'light') {
    document.body.classList.add('theme-light');
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'inline-block';
  } else {
    document.body.classList.remove('theme-light');
    sunIcon.style.display = 'inline-block';
    moonIcon.style.display = 'none';
  }
  
  themeToggle.addEventListener('click', () => {
    const isLight = document.body.classList.contains('theme-light');
    if (isLight) {
      document.body.classList.remove('theme-light');
      localStorage.setItem('theme', 'dark');
      sunIcon.style.display = 'inline-block';
      moonIcon.style.display = 'none';
      log(t('log-theme-dark'), 'system');
    } else {
      document.body.classList.add('theme-light');
      localStorage.setItem('theme', 'light');
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'inline-block';
      log(t('log-theme-light'), 'system');
    }
  });
}

// ABOUT & CONNECTION MODALS
function initModal() {
  const infoModal = document.getElementById('info-modal');
  const btnAbout = document.getElementById('btn-about');
  const btnInfoToggle = document.getElementById('btn-info-toggle');
  const btnInfoClose = document.getElementById('btn-modal-close');
  
  const connModal = document.getElementById('conn-modal');
  const btnStatus = document.getElementById('server-status');
  const btnConnClose = document.getElementById('btn-conn-modal-close');
  const connModalBody = document.getElementById('conn-modal-body-content');

  if (window.electronAPI && window.electronAPI.isElectron) {
    if (btnStatus) btnStatus.style.display = 'none';
  }

  // Open Info Modal
  if (infoModal && btnInfoClose) {
    const openAboutModal = (e) => {
      e.preventDefault();
      infoModal.style.display = 'flex';
    };
    
    if (btnAbout) {
      btnAbout.addEventListener('click', openAboutModal);
    }
    if (btnInfoToggle) {
      btnInfoToggle.addEventListener('click', openAboutModal);
    }
    
    btnInfoClose.addEventListener('click', () => {
      infoModal.style.display = 'none';
    });
    
    infoModal.addEventListener('click', (e) => {
      if (e.target === infoModal) {
        infoModal.style.display = 'none';
      }
    });
  }

  // Open Connection Modal
  if (connModal && btnStatus && btnConnClose && connModalBody) {
    btnStatus.addEventListener('click', (e) => {
      e.preventDefault();
      const activeLang = getLang();
      connModalBody.innerHTML = getConnectionModalContent(state.isServerConnected, activeLang);
      connModal.style.display = 'flex';

      // Bind dynamic manual shutdown button
      const btnShutdown = document.getElementById('btn-shutdown-server');
      if (btnShutdown) {
        btnShutdown.addEventListener('click', async () => {
          btnShutdown.setAttribute('disabled', 'true');
          btnShutdown.textContent = t('shutting-down');
          
          try {
            await fetch('/api/shutdown', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            log(t('log-server-stopped'), 'system');
          } catch (err) {
            // Error is expected since server is shutting down
          }
          
          // Close modal
          connModal.style.display = 'none';
        });
      }
    });

    btnConnClose.addEventListener('click', () => {
      connModal.style.display = 'none';
    });

    connModal.addEventListener('click', (e) => {
      if (e.target === connModal) {
        connModal.style.display = 'none';
      }
    });
  }

  // Close modals with ESC key
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (infoModal && infoModal.style.display === 'flex') {
        infoModal.style.display = 'none';
      }
      if (connModal && connModal.style.display === 'flex') {
        connModal.style.display = 'none';
      }
    }
  });
}

// HEALTH CHECK
function updateServerStatus(connected) {
  if (state.isServerConnected === connected) return; // avoid redundant updates
  state.isServerConnected = connected;
  
  if (el.serverStatus) {
    if (window.electronAPI && window.electronAPI.isElectron) {
      el.serverStatus.style.display = 'none';
      return;
    }
    const activeLang = getLang();
    if (connected) {
      const text = TRANSLATIONS[activeLang]['server-connected'];
      el.serverStatus.innerHTML = `<span class="dot green"></span> <span data-i18n="server-connected">${text}</span>`;
      el.serverStatus.classList.remove('offline');
    } else {
      const text = TRANSLATIONS[activeLang]['server-disconnected'];
      el.serverStatus.innerHTML = `<span class="dot red"></span> <span data-i18n="server-disconnected">${text}</span>`;
      el.serverStatus.classList.add('offline');
    }
  }
  
  updateUIState();
}

async function checkServerHealth() {
  try {
    const response = await fetch('/api/health', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    updateServerStatus(response.ok);
  } catch (err) {
    updateServerStatus(false);
  }
}

function initHealthCheck() {
  checkServerHealth();
  setInterval(checkServerHealth, 5000);
}

// EVENT LISTENERS
el.btnSelectFolder.addEventListener('click', selectFolder);
el.btnVerifyPath.addEventListener('click', verifyPath);
el.folderPath.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') verifyPath();
});

el.btnAnalyzeSplit.addEventListener('click', analyzeSplit);
el.btnExecuteSplit.addEventListener('click', executeSplit);

el.btnAnalyzeCleanup.addEventListener('click', analyzeCleanup);
el.btnExecuteCleanup.addEventListener('click', executeCleanup);

el.btnAnalyzeRename.addEventListener('click', analyzeRename);
el.btnExecuteRename.addEventListener('click', executeRename);

// Unlock/Lock Execute Rename dynamically as user types prefix
el.renamePrefix.addEventListener('input', () => {
  const prefix = el.renamePrefix.value.trim();
  const totalGroups = parseInt(el.renameTotalGroups.textContent, 10) || 0;
  
  if (prefix && totalGroups > 0 && el.renameResults.style.display !== 'none') {
    el.btnExecuteRename.removeAttribute('disabled');
  } else {
    el.btnExecuteRename.setAttribute('disabled', 'true');
  }
});

el.btnClearConsole.addEventListener('click', clearConsole);

// Initial state reset
updateUIState();
initLanguage();
initTheme();
initModal();
initHealthCheck();

log(t('log-app-loaded'), 'success');
log(t('log-app-welcome'), 'info');
