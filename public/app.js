'use strict';

// =====================================================================================
// Orphan Raw Cleaner: user interface.
// This file only shows things and asks questions. Every file operation happens in the
// main process (main.js + src/core), reached through window.api (preload.js).
// =====================================================================================

const BUG_REPORT_URL = 'https://github.com/kacperrogosz/orphan-raw-cleaner/issues';
// Contact for people without a GitHub account. main.js opens exactly this mailto link (nothing else but https).
const CONTACT_EMAIL = 'hello.krogosz@gmail.com';
const FAQ_URL = 'https://github.com/kacperrogosz/orphan-raw-cleaner/blob/main/FAQ.md';
// "Check for updates" only opens this page in the web browser; the app itself never goes online.
// The Gumroad page (not GitHub), because most users aren't technical. Its description shows the latest version.
// Keep in sync with the footer link in index.html.
const UPDATES_URL = 'https://krogosz.gumroad.com/l/orphan-raw-cleaner';
const TRASH_NAME = '_OrphanRawCleaner_Trash';
const LIST_LIMIT = 300; // max file names shown in a list

// -------------------------------------------------------------------------------------
// TRANSLATIONS
// -------------------------------------------------------------------------------------
const TRANSLATIONS = {
  en: {
    'app-title-head': 'Orphan Raw Cleaner',
    'app-subtitle': "Find RAW files whose JPG you deleted, and set them aside safely.",
    'safety-line': "Files are only moved, never deleted. Every step can be undone.",
    'no-api-warning': '⚠️ This page only works inside the Orphan Raw Cleaner app.',
    'path-header': "Photo session folder",
    'path-verified': 'Folder OK',
    'path-placeholder': "D:\\Photos\\2026-06-14_Wedding",
    'select-btn-text': "Choose folder…",
    'verify-btn-text': 'Check',
    'path-help': "One shoot, not a whole drive or photo library.",
    'interrupted-banner': '⚠️ A previous operation in this folder was interrupted (for example by a crash or power loss). Click <strong>Undo</strong> to put all its files back before doing anything else.',
    'open-trash-btn': 'Open trash folder',
    'undo-btn': 'Undo',
    'history-last': 'Last operation: <strong>{op}</strong> · {count} files · {date}',
    'history-last-partial': 'Last operation: <strong>{op}</strong> · {count} files · {date} · <em>undo was incomplete; you can try again</em>',

    'rename-title': "Rename",
    'optional-tag': "Optional",
    'how-link': "How it works",
    'rename-setup-btn': "Set up…",
    'rename-hide-btn': "Hide options",
    'rename-desc': "Gives every photo a clear numbered name, like Wedding_1.",
    'rename-prefix-label': 'Name prefix',
    'rename-prefix-placeholder': 'e.g. Wedding',
    'rename-prefix-help': "Letters, digits, spaces, - _ .",
    'rename-start-label': 'First number',
    'rename-sort-label': 'Numbering order',
    'sort-date': "By capture time",
    'sort-name': "By file name",
    'rename-merge-check': "Gather photos from subfolders into this folder",
    'analyze-btn': "Analyze",
    'stat-pairs': 'Shots with JPG/HEIF + RAW:',
    'stat-single-jpg': 'JPG/HEIF only:',
    'stat-single-raw': 'RAW only:',
    'stat-sidecars': '.xmp sidecar files:',
    'stat-total': 'Shots to rename:',
    'rename-exec-btn': "Rename files…",

    'split-title': 'Split JPG / RAW',
    'split-desc': "Moves JPGs and RAWs into separate folders, ready for culling.",
    'stat-jpg': 'JPG files:',
    'stat-heif': 'HEIF files:',
    'stat-raw': 'RAW files:',
    'stat-split-total': 'Files to move:',
    'split-exec-btn': "Move into folders…",

    'cleanup-title': "Clean up orphaned RAWs",
    'cleanup-desc': "Finds RAWs whose JPG you deleted and moves them to a trash folder.",
    'cleanup-analyze-btn': "Find orphaned RAWs",
    'stat-active-jpg': "JPGs kept:",
    'stat-all-raw': 'RAW files:',
    'stat-orphaned': "RAWs without a JPG:",
    'cleanup-exec-btn': "Move orphaned RAWs to trash…",
    'cleanup-cull-hint': "First, delete the shots you don’t want from the JPG folder.",
    'cull-title': "Cull",

    // feedback shown inside the cards
    'status-working': 'Working… With many files this can take a while. Please keep the app open.',
    'status-rename-next': "Next: step 2, Split JPG / RAW (optional).",
    'status-split-next': "Next: in your photo viewer, delete the shots you don’t want from the JPG folder. Then run step 3.",
    'status-cleanup-done': 'Done. Moved {count} RAW files to the trash folder.',
    'status-cleanup-next': 'Check them in the trash folder first. When you\'re sure you don\'t need them, delete the "{trash}" folder yourself to free up disk space. Until you do, Undo can put them back.',
    'status-failures': "{n} files could not be moved. Details are in History below (Show details).",
    'status-see-log': "Details are in History below (Show details).",

    'console-title': "History",
    'console-clear-btn': 'Clear',
    'console-show-btn': "Show details",
    'console-hide-btn': "Hide details",
    'footer-credit': 'Free and open source (MIT License)',
    'footer-about': 'About',
    'footer-updates': 'Check for updates',
    'footer-bug': 'Report a bug',
    'modal-title': 'About Orphan Raw Cleaner',
    'cancel-btn': 'Cancel',
    'aria-lang': "Przełącz na polski",
    'aria-theme': "Switch between light and dark",
    'aria-about': "About",
    'aria-close': "Close",
    'more-files': '…and {n} more',

    // review list (untick to leave out)
    'review-title': 'Check the list. Untick anything you want to leave as it is.',
    'review-count': '{n} of {total} ticked',
    'review-all': 'Tick all',
    'review-none': 'Untick all',
    'review-shift': 'Tip: hold Shift and click to tick or untick a whole range.',
    'review-hint-cleanup': 'Unticked RAWs stay in the RAW folder, together with their .xmp files.',
    'review-hint-split': 'Each line is one shot. Unticked shots stay where they are (JPG, RAW and .xmp together).',
    'review-hint-rename': 'Each line is one shot. Unticked shots keep their names and are left out of the numbering.',
    'review-xmp': '+ .xmp',
    'review-nothing': 'Nothing is ticked. Tick at least one line to continue.',
    'confirm-left-out-cleanup': '{n} unticked RAW files stay where they are.',
    'confirm-left-out-shots': '{n} unticked shots stay as they are.',
    'log-left-out': '{n} unticked items were left as they are.',

    // operation names
    'op-cleanup': 'Clean up orphaned RAWs',
    'op-split': 'Split JPG / RAW',
    'op-rename': "Rename",

    // confirmation dialogs
    'confirm-cleanup-title': 'Move orphaned RAWs to the trash folder?',
    'confirm-cleanup-text': "{count} RAW files have no JPG/HEIF with the same name and will be moved to \"{trash}\" inside this folder. Nothing is deleted. You can undo this.",
    'confirm-cleanup-sidecars': '{n} .xmp sidecar files of these RAWs will be moved with them.',
    'confirm-cleanup-ok': 'Move {count} files',
    'confirm-split-title': 'Move files into subfolders?',
    'confirm-split-text': "{count} files lying directly in this folder will be moved into the JPG, HEIF and RAW subfolders. You can undo this.",
    'confirm-split-ok': 'Move {count} files',
    'confirm-rename-title': 'Rename files?',
    'confirm-rename-text': '{count} files will get new names. Examples:',
    'confirm-rename-merge': "All photos will be moved into this folder. Folders left empty will be moved to the trash folder.",
    'confirm-rename-from-folders': 'Photos will be taken out of {n} subfolders.',
    'confirm-rename-undo': 'A record of every change is saved, and you can undo this.',
    'confirm-catalog': 'If these photos are already in a Lightroom or Capture One catalog, the catalog will lose track of them. Do this before importing.',
    'confirm-rename-ok': 'Rename {count} files',
    'confirm-undo-title': 'Undo the last operation?',
    'confirm-undo-text': '"{op}" from {date} ({count} files) will be reversed: every file goes back to where it was. Files are never overwritten; if a place is already taken, that file stays where it is and is reported.',
    'confirm-undo-ok': 'Undo',
    'typed-confirm-label': 'This is a large change. To confirm, type the number of files: {count}',

    // notices
    'notice-HIGH_ORPHAN_RATIO': '⚠️ {percent}% of all RAW files would be moved. Did you really delete that many JPG/HEIF files? If the JPG folder is still syncing or files are missing, stop here.',
    'notice-LARGE_OPERATION': '⚠️ This affects more than 1000 files. You will need to type the number of files to confirm.',
    'notice-RAW_OUTSIDE_RAW_FOLDER': 'ℹ️ {n} RAW files outside the "{raw}" folder were ignored and will not be touched.',
    'notice-KEEPER_OUTSIDE_JPG_FOLDER': 'ℹ️ {n} RAW files are kept because a JPG/HEIF with the same name is outside the "{jpg}" folder (for example in "Selects"). If you rejected those JPGs, delete them, then search again.',
    'notice-rescued': "ℹ️ {n} RAW files are kept: their JPG/HEIF has a different name but the same capture time.",
    'notice-paired-by-time': 'ℹ️ {n} JPG/HEIF and RAW files with different names were matched by capture time.',
    'notice-raw-only': 'ℹ️ {n} shots have a RAW but no JPG/HEIF. Step 3 will treat them as orphaned later.',
    'notice-leftover-temps': '⚠️ {n} files with a temporary name ({suffix}) were found. Use Undo first, if a previous rename was interrupted.',
    'notice-conflicts': '⛔ These names are already taken, so nothing will be changed:',
    'notice-unchanged': 'ℹ️ {n} files already have the right name and stay as they are.',

    // blockers (operation not possible)
    'block-INTERRUPTED_OPERATION': '⛔ A previous operation was interrupted. Use Undo first.',
    'block-NO_KEEPER_FOLDER': "⛔ No folder with JPG or HEIF files found. Run step 2 first, or put your JPG/HEIF files in their own subfolder (any name, e.g. JPG or JPEG).",
    'block-NO_RAW_FOLDER': "⛔ No folder with RAW files found. Run step 2 first, or put your RAW files in their own subfolder (any name, e.g. RAW or NEF).",
    'block-FOLDERS_UNCLEAR': "Which folders should be compared? The app can't tell for sure. Pick the folder with your JPG/HEIF files and the folder with your RAW files. Only RAWs in the RAW folder can be moved.",
    'pick-jpg-label': 'Folder with your JPG/HEIF files',
    'pick-raw-label': 'Folder with your RAW files',
    'pick-choose': 'Choose…',
    'pick-use-btn': 'Find orphaned RAWs in these folders',
    'notice-folders-used': 'ℹ️ Compared folders: JPG/HEIF in "{jpg}", RAW in "{raw}".',
    'confirm-cleanup-folders': 'RAW folder: "{raw}". Compared with: "{jpg}".',
    'split-already': 'Already split',
    'split-already-detail': 'Folders: {folders}',
    'block-NO_KEEPERS': '⛔ The JPG/HEIF folder is empty. Every RAW would look orphaned, so cleanup is blocked. Make sure your JPG files are there (and fully synced) before continuing.',
    'block-NAME_CONFLICTS': '⛔ Some files already exist in the target folders, so nothing will be moved:',

    // errors
    'err-FOLDER_EMPTY_PATH': "Type a folder path or click \"Choose folder…\".",
    'err-FOLDER_NOT_ABSOLUTE': 'Type the full path, starting with a drive letter (e.g. D:\\Photos\\Session).',
    'err-FOLDER_NOT_FOUND': 'This folder does not exist.',
    'err-FOLDER_NOT_DIR': 'This path points to a file, not a folder.',
    'err-FOLDER_DRIVE_ROOT': 'A whole drive cannot be used. Choose the folder of one photo session.',
    'err-FOLDER_SYSTEM_FOLDER': 'This is a system or program folder and cannot be used.',
    'err-FOLDER_PROFILE_FOLDER': 'This is a main user folder (like Pictures or Desktop). Choose the folder of one photo session inside it.',
    'err-FOLDER_INSIDE_TRASH': 'This folder is inside a trash folder and cannot be used.',
    'err-FOLDER_CODE_FOLDER': 'This folder contains program code or a software project ("{marker}"), not a photo shoot. Choose the folder of one shoot.',
    'err-FOLDER_PHOTO_CATALOG': 'This folder contains a photo catalog or library ("{marker}"). Renaming or moving files here would break the catalog\'s links to them. Choose a folder of photos without a catalog.',
    'err-FOLDER_NOT_CONFIRMED': "This folder doesn't look like one photo shoot. Tick \"I'm sure\" under the folder box first.",
    'survey-title': "⚠️ This doesn't look like one photo shoot",
    'survey-explain': 'Renaming or moving files here could mix up photos from many places. Choose the folder of one shoot instead. Continue only if you are sure.',
    'survey-sure': "I'm sure this folder is one photo shoot",
    'survey-MANY_SUBFOLDERS': '{n} subfolders',
    'survey-MANY_OTHER_FILES': '{n} files that are not photos or videos ({percent}% of all files)',
    'survey-LONG_DATE_RANGE': 'Photos taken over {days} days ({from} – {to})',
    'survey-MANY_SHOTS': '{n} shots',
    'survey-TOO_MANY_FILES': 'More than {n} files and folders (the check stopped there)',
    'err-BUSY': 'Another operation is still running. Please wait.',
    'err-PLAN_EXPIRED': 'The analysis is out of date. Please click Analyze again.',
    'err-PLAN_INVALID': 'Please run the analysis first.',
    'err-CONFIRMATION_MISMATCH': 'The confirmation did not match. Nothing was changed.',
    'err-CHANGED_SINCE_ANALYSIS': 'Files in the folder changed after the analysis. Nothing was changed. Please analyze again.',
    'err-NOTHING_TO_DO': 'There is nothing to do.',
    'err-FOLDER_CHOICE_INVALID': "Those folders can't be used. Pick two different folders inside the session folder, then try again.",
    'err-SELECTION_INVALID': 'The list of unticked files did not match the analysis. Nothing was changed. Please analyze again.',
    'err-INVALID_PREFIX': 'The prefix may only contain letters, digits, spaces, "-", "_" and ".", and must start with a letter or digit.',
    'err-INVALID_START_NUMBER': 'The first number must be a whole number between 0 and 9999999.',
    'err-FAILED_AND_REVERTED': 'Renaming failed ({error}). All changes were reverted; your files have their original names.',
    'err-FAILED_REVERT_INCOMPLETE': 'Renaming failed ({error}) and some files could not be reverted automatically. Use Undo again, and check the manifest.csv file in the trash folder.',
    'err-TRASH_NOT_FOUND': "There is no trash folder in this folder yet.",
    'err-NOTHING_TO_UNDO': 'There is nothing to undo.',
    'err-UNEXPECTED': 'Unexpected error: {message}',
    'err-generic': 'Error: {code}',

    // log
    'log-theme-dark': 'Switched to dark theme.',
    'log-theme-light': 'Switched to light theme.',
    'log-lang-pl': 'Przełączono język na polski.',
    'log-lang-en': 'Language switched to English.',
    'log-lang-cleared': "Step results were cleared after the language change. Run a step again to see them.",
    'log-console-cleared': 'Log cleared.',
    'log-app-loaded': 'Orphan Raw Cleaner is ready.',
    'log-app-welcome': 'Start by choosing the folder of one photo session.',
    'log-folder-select-cancel': 'Folder selection cancelled.',
    'log-folder-verify-success': 'Folder OK: {path}',
    'log-analyze-start': 'Analyzing…',
    'log-cancelled': 'Cancelled. Nothing was changed.',
    'log-split-success': 'Done. Moved JPG: {jpg}, HEIF: {heif}, RAW: {raw}.',
    'log-cleanup-detected': 'Orphaned RAWs found: {count}',
    'log-cleanup-none': 'Every RAW file has its JPG/HEIF. Nothing to move.',
    'log-cleanup-success': 'Moved {count} RAW files to the trash folder: {path}',
    'log-rename-success': 'Done. Renamed {count} files.',
    'log-rename-dirs': 'Moved {n} empty folders to the trash folder.',
    'log-failures': '{n} files could not be moved (details in manifest.csv in the trash folder):',
    'log-undo-success': 'Undo complete: {count} files restored.',
    'log-undo-partial': 'Undo incomplete: {count} files restored, {n} problems:',
    'status-undo-missing': "{n} files were not found, for example JPGs you deleted while culling. Only those couldn't be restored. Details are in History below (Show details).",
    'log-undo-missing': '{n} files were not found, so they could not be restored:',
    'problem-FILE_MISSING': 'missing: {file}',
    'problem-ORIGINAL_OCCUPIED': 'original place already taken: {file}',
    'problem-other': '{code}: {file}',

    // summary total once something is unticked (U21)
    'stat-of': '{n} of {total}',

    // singular forms, used by t() when the number is 1 (U22)
    'history-last#one': 'Last operation: <strong>{op}</strong> · 1 file · {date}',
    'history-last-partial#one': 'Last operation: <strong>{op}</strong> · 1 file · {date} · <em>undo was incomplete; you can try again</em>',
    'status-cleanup-done#one': 'Done. Moved 1 RAW file to the trash folder.',
    'status-failures#one': "1 file could not be moved. Details are in History below (Show details).",
    'more-files#one': '…and 1 more',
    'confirm-left-out-cleanup#one': '1 unticked RAW file stays where it is.',
    'confirm-left-out-shots#one': '1 unticked shot stays as it is.',
    'log-left-out#one': '1 unticked item was left as it is.',
    'confirm-cleanup-text#one': "1 RAW file has no JPG/HEIF with the same name and will be moved to \"{trash}\" inside this folder. Nothing is deleted. You can undo this.",
    'confirm-cleanup-sidecars#one': '1 .xmp sidecar file will be moved with them.',
    'confirm-cleanup-ok#one': 'Move 1 file',
    'confirm-split-text#one': "1 file lying directly in this folder will be moved into the JPG, HEIF and RAW subfolders. You can undo this.",
    'confirm-split-ok#one': 'Move 1 file',
    'confirm-rename-text#one': '1 file will get a new name:',
    'confirm-rename-from-folders#one': 'Photos will be taken out of 1 subfolder.',
    'confirm-rename-ok#one': 'Rename 1 file',
    'confirm-undo-text#one': '"{op}" from {date} (1 file) will be reversed: the file goes back to where it was. Files are never overwritten; if its place is already taken, it stays where it is and is reported.',
    'notice-RAW_OUTSIDE_RAW_FOLDER#one': 'ℹ️ 1 RAW file outside the "{raw}" folder was ignored and will not be touched.',
    'notice-KEEPER_OUTSIDE_JPG_FOLDER#one': 'ℹ️ 1 RAW file is kept because a JPG/HEIF with the same name is outside the "{jpg}" folder (for example in "Selects"). If you rejected that JPG, delete it, then search again.',
    'notice-rescued#one': "ℹ️ 1 RAW file is kept: its JPG/HEIF has a different name but the same capture time.",
    'notice-paired-by-time#one': 'ℹ️ 1 JPG/HEIF and RAW pair with different names was matched by capture time.',
    'notice-raw-only#one': 'ℹ️ 1 shot has a RAW but no JPG/HEIF. Step 3 will treat it as orphaned later.',
    'notice-leftover-temps#one': '⚠️ 1 file with a temporary name ({suffix}) was found. Use Undo first, if a previous rename was interrupted.',
    'notice-unchanged#one': 'ℹ️ 1 file already has the right name and stays as it is.',
    'log-cleanup-success#one': 'Moved 1 RAW file to the trash folder: {path}',
    'log-rename-success#one': 'Done. Renamed 1 file.',
    'log-rename-dirs#one': 'Moved 1 empty folder to the trash folder.',
    'log-failures#one': '1 file could not be moved (details in manifest.csv in the trash folder):',
    'log-undo-success#one': 'Undo complete: 1 file restored.',
    'status-undo-missing#one': "1 file was not found, for example a JPG you deleted while culling. Only that file couldn't be restored. Details are in History below (Show details).",
    'log-undo-missing#one': '1 file was not found, so it could not be restored:'
  },

  pl: {
    'app-title-head': 'Orphan Raw Cleaner',
    'app-subtitle': "Znajdź pliki RAW, których JPG usunięto, i bezpiecznie odłóż je na bok.",
    'safety-line': "Pliki są tylko przenoszone, nigdy kasowane. Każdy krok można cofnąć.",
    'no-api-warning': '⚠️ Ta strona działa tylko wewnątrz aplikacji Orphan Raw Cleaner.',
    'path-header': "Folder sesji zdjęciowej",
    'path-verified': 'Folder poprawny',
    'path-placeholder': "D:\\Zdjęcia\\2026-06-14_Ślub",
    'select-btn-text': "Wybierz folder…",
    'verify-btn-text': 'Sprawdź',
    'path-help': "Jedna sesja, nie cały dysk ani biblioteka zdjęć.",
    'interrupted-banner': '⚠️ Poprzednia operacja w tym folderze została przerwana (np. przez awarię lub brak prądu). Kliknij <strong>Cofnij</strong>, aby przywrócić wszystkie jej pliki, zanim zrobisz cokolwiek innego.',
    'open-trash-btn': 'Otwórz folder kosza',
    'undo-btn': 'Cofnij',
    'history-last': 'Ostatnia operacja: <strong>{op}</strong> · plików: {count} · {date}',
    'history-last-partial': 'Ostatnia operacja: <strong>{op}</strong> · plików: {count} · {date} · <em>cofanie było niepełne; możesz spróbować ponownie</em>',

    'rename-title': "Zmiana nazw",
    'optional-tag': "Opcjonalnie",
    'how-link': "Jak to działa",
    'rename-setup-btn': "Ustaw…",
    'rename-hide-btn': "Ukryj opcje",
    'rename-desc': "Nadaje każdemu zdjęciu czytelną nazwę z numerem, np. Ślub_1.",
    'rename-prefix-label': 'Prefiks nazwy',
    'rename-prefix-placeholder': 'np. Ślub',
    'rename-prefix-help': "Litery, cyfry, spacje, - _ .",
    'rename-start-label': 'Pierwszy numer',
    'rename-sort-label': 'Kolejność numeracji',
    'sort-date': "Według czasu wykonania",
    'sort-name': "Według nazwy pliku",
    'rename-merge-check': "Zbierz zdjęcia z podfolderów do tego folderu",
    'analyze-btn': "Analizuj",
    'stat-pairs': 'Zdjęcia z JPG/HEIF + RAW:',
    'stat-single-jpg': 'Tylko JPG/HEIF:',
    'stat-single-raw': 'Tylko RAW:',
    'stat-sidecars': 'Pliki .xmp:',
    'stat-total': 'Zdjęcia do zmiany nazw:',
    'rename-exec-btn': "Zmień nazwy…",

    'split-title': 'Rozdziel JPG / RAW',
    'split-desc': "Przenosi JPG i RAW do osobnych folderów, gotowych do selekcji.",
    'stat-jpg': 'Pliki JPG:',
    'stat-heif': 'Pliki HEIF:',
    'stat-raw': 'Pliki RAW:',
    'stat-split-total': 'Pliki do przeniesienia:',
    'split-exec-btn': "Przenieś do folderów…",

    'cleanup-title': "Sprzątanie osieroconych RAW",
    'cleanup-desc': "Znajduje RAW, których JPG usunięto, i przenosi je do folderu kosza.",
    'cleanup-analyze-btn': "Znajdź osierocone RAW",
    'stat-active-jpg': "Zachowane JPG:",
    'stat-all-raw': 'Pliki RAW:',
    'stat-orphaned': "RAW bez JPG:",
    'cleanup-exec-btn': "Przenieś osierocone RAW do kosza…",
    'cleanup-cull-hint': "Najpierw usuń nieudane zdjęcia z folderu JPG.",
    'cull-title': "Selekcja",

    'status-working': 'Trwa praca… Przy wielu plikach może to chwilę potrwać. Nie zamykaj programu.',
    'status-rename-next': "Dalej: krok 2, Rozdziel JPG / RAW (opcjonalnie).",
    'status-split-next': "Dalej: w przeglądarce zdjęć usuń nieudane ujęcia z folderu JPG. Potem wykonaj krok 3.",
    'status-cleanup-done': 'Gotowe. Przeniesiono pliki RAW do folderu kosza: {count}.',
    'status-cleanup-next': 'Najpierw sprawdź je w folderze kosza. Gdy masz pewność, że nie są Ci potrzebne, sam usuń folder „{trash}”, aby zwolnić miejsce na dysku. Dopóki tego nie zrobisz, przycisk Cofnij może je przywrócić.',
    'status-failures': "Nie udało się przenieść plików: {n}. Szczegóły są w Historii poniżej (Pokaż szczegóły).",
    'status-see-log': "Szczegóły są w Historii poniżej (Pokaż szczegóły).",

    'console-title': "Historia",
    'console-clear-btn': 'Wyczyść',
    'console-show-btn': "Pokaż szczegóły",
    'console-hide-btn': "Ukryj szczegóły",
    'footer-credit': 'Darmowy program open source (licencja MIT)',
    'footer-about': 'O programie',
    'footer-updates': 'Sprawdź aktualizacje',
    'footer-bug': 'Zgłoś błąd',
    'modal-title': 'O programie Orphan Raw Cleaner',
    'cancel-btn': 'Anuluj',
    'aria-lang': "Switch to English",
    'aria-theme': "Przełącz motyw jasny / ciemny",
    'aria-about': "O programie",
    'aria-close': "Zamknij",
    'more-files': '…i jeszcze {n}',

    'review-title': 'Sprawdź listę. Odznacz to, czego nie chcesz ruszać.',
    'review-count': 'Zaznaczono {n} z {total}',
    'review-all': 'Zaznacz wszystko',
    'review-none': 'Odznacz wszystko',
    'review-shift': 'Wskazówka: przytrzymaj Shift i kliknij, aby zaznaczyć lub odznaczyć cały zakres.',
    'review-hint-cleanup': 'Odznaczone pliki RAW zostaną w folderze RAW, razem ze swoimi plikami .xmp.',
    'review-hint-split': 'Każdy wiersz to jedno zdjęcie. Odznaczone zdjęcia zostaną na miejscu (JPG, RAW i .xmp razem).',
    'review-hint-rename': 'Każdy wiersz to jedno zdjęcie. Odznaczone zdjęcia zachowają swoje nazwy i nie dostaną numeru.',
    'review-xmp': '+ .xmp',
    'review-nothing': 'Nic nie jest zaznaczone. Zaznacz co najmniej jeden wiersz, aby kontynuować.',
    'confirm-left-out-cleanup': 'Odznaczone pliki RAW zostaną na swoim miejscu: {n}.',
    'confirm-left-out-shots': 'Odznaczone zdjęcia zostaną bez zmian: {n}.',
    'log-left-out': 'Odznaczone pozycje pozostawiono bez zmian: {n}.',

    'op-cleanup': "Sprzątanie osieroconych RAW",
    'op-split': 'Rozdzielanie JPG / RAW',
    'op-rename': "Zmiana nazw",

    'confirm-cleanup-title': 'Przenieść osierocone RAW do folderu kosza?',
    'confirm-cleanup-text': "Plików RAW bez JPG/HEIF o tej samej nazwie: {count}. Zostaną przeniesione do folderu „{trash}” wewnątrz tego folderu. Nic nie zostanie skasowane. Tę operację można cofnąć.",
    'confirm-cleanup-sidecars': 'Razem z nimi zostaną przeniesione ich pliki .xmp: {n}.',
    'confirm-cleanup-ok': 'Przenieś pliki ({count})',
    'confirm-split-title': 'Przenieść pliki do podfolderów?',
    'confirm-split-text': "Plików leżących bezpośrednio w tym folderze: {count}. Zostaną przeniesione do podfolderów JPG, HEIF i RAW. Tę operację można cofnąć.",
    'confirm-split-ok': 'Przenieś pliki ({count})',
    'confirm-rename-title': 'Zmienić nazwy plików?',
    'confirm-rename-text': 'Plików, które dostaną nowe nazwy: {count}. Przykłady:',
    'confirm-rename-merge': "Wszystkie zdjęcia zostaną przeniesione do tego folderu. Puste foldery trafią do folderu kosza.",
    'confirm-rename-from-folders': 'Zdjęcia zostaną wyjęte z podfolderów: {n}.',
    'confirm-rename-undo': 'Każda zmiana jest zapisywana i można ją cofnąć.',
    'confirm-catalog': 'Jeśli te zdjęcia są już w katalogu Lightroom lub Capture One, katalog straci do nich dostęp. Zrób to przed importem.',
    'confirm-rename-ok': 'Zmień nazwy ({count})',
    'confirm-undo-title': 'Cofnąć ostatnią operację?',
    'confirm-undo-text': 'Operacja „{op}” z {date} (plików: {count}) zostanie odwrócona: każdy plik wróci na swoje miejsce. Pliki nigdy nie są nadpisywane; jeśli miejsce jest zajęte, plik zostaje tam, gdzie jest, i zostanie to zgłoszone.',
    'confirm-undo-ok': 'Cofnij',
    'typed-confirm-label': 'To duża zmiana. Aby potwierdzić, wpisz liczbę plików: {count}',

    'notice-HIGH_ORPHAN_RATIO': '⚠️ Przeniesionych zostałoby {percent}% wszystkich plików RAW. Czy na pewno usunięto aż tyle plików JPG/HEIF? Jeśli folder JPG nadal się synchronizuje lub brakuje w nim plików, przerwij.',
    'notice-LARGE_OPERATION': '⚠️ Operacja dotyczy ponad 1000 plików. Aby ją potwierdzić, trzeba będzie wpisać liczbę plików.',
    'notice-RAW_OUTSIDE_RAW_FOLDER': 'ℹ️ Pominięto pliki RAW poza folderem „{raw}”: {n}. Nie zostaną ruszone.',
    'notice-KEEPER_OUTSIDE_JPG_FOLDER': 'ℹ️ Zachowane pliki RAW: {n}, bo plik JPG/HEIF o tej samej nazwie leży poza folderem „{jpg}” (np. w „Selects”). Jeśli te JPG są odrzucone, usuń je i wyszukaj ponownie.',
    'notice-rescued': "ℹ️ Zachowane pliki RAW, których JPG/HEIF ma inną nazwę, ale ten sam czas wykonania: {n}.",
    'notice-paired-by-time': 'ℹ️ Pliki JPG/HEIF i RAW o różnych nazwach dopasowane po czasie wykonania: {n}.',
    'notice-raw-only': 'ℹ️ Zdjęcia, które mają RAW, ale nie mają JPG/HEIF: {n}. Krok 3 potraktuje je później jako osierocone.',
    'notice-leftover-temps': '⚠️ Znaleziono pliki z tymczasową nazwą ({suffix}): {n}. Jeśli poprzednia zmiana nazw została przerwana, najpierw użyj przycisku Cofnij.',
    'notice-conflicts': '⛔ Te nazwy są już zajęte, więc nic nie zostanie zmienione:',
    'notice-unchanged': 'ℹ️ Pliki, które już mają właściwą nazwę i zostaną bez zmian: {n}.',

    'block-INTERRUPTED_OPERATION': '⛔ Poprzednia operacja została przerwana. Najpierw użyj przycisku Cofnij.',
    'block-NO_KEEPER_FOLDER': "⛔ Nie znaleziono folderu z plikami JPG ani HEIF. Najpierw wykonaj krok 2 albo umieść pliki JPG/HEIF w osobnym podfolderze (o dowolnej nazwie, np. JPG lub JPEG).",
    'block-NO_RAW_FOLDER': "⛔ Nie znaleziono folderu z plikami RAW. Najpierw wykonaj krok 2 albo umieść pliki RAW w osobnym podfolderze (o dowolnej nazwie, np. RAW lub NEF).",
    'block-FOLDERS_UNCLEAR': "Które foldery porównać? Program nie ma pewności. Wybierz folder z plikami JPG/HEIF i folder z plikami RAW. Przenoszone mogą być tylko pliki RAW z folderu RAW.",
    'pick-jpg-label': 'Folder z plikami JPG/HEIF',
    'pick-raw-label': 'Folder z plikami RAW',
    'pick-choose': 'Wybierz…',
    'pick-use-btn': 'Znajdź osierocone RAW w tych folderach',
    'notice-folders-used': 'ℹ️ Porównywane foldery: JPG/HEIF w „{jpg}”, RAW w „{raw}”.',
    'confirm-cleanup-folders': 'Folder RAW: „{raw}”. Porównanie z: „{jpg}”.',
    'split-already': 'Już rozdzielone',
    'split-already-detail': 'Foldery: {folders}',
    'block-NO_KEEPERS': '⛔ Folder JPG/HEIF jest pusty. Każdy RAW wyglądałby na osierocony, więc czyszczenie jest zablokowane. Upewnij się, że pliki JPG są na miejscu (i w pełni zsynchronizowane).',
    'block-NAME_CONFLICTS': '⛔ Niektóre pliki już istnieją w folderach docelowych, więc nic nie zostanie przeniesione:',

    'err-FOLDER_EMPTY_PATH': "Wpisz ścieżkę folderu lub kliknij „Wybierz folder…”.",
    'err-FOLDER_NOT_ABSOLUTE': 'Wpisz pełną ścieżkę zaczynającą się od litery dysku (np. D:\\Zdjęcia\\Sesja).',
    'err-FOLDER_NOT_FOUND': 'Ten folder nie istnieje.',
    'err-FOLDER_NOT_DIR': 'Ta ścieżka prowadzi do pliku, a nie do folderu.',
    'err-FOLDER_DRIVE_ROOT': 'Nie można użyć całego dysku. Wybierz folder jednej sesji zdjęciowej.',
    'err-FOLDER_SYSTEM_FOLDER': 'To folder systemowy lub folder programu i nie można go użyć.',
    'err-FOLDER_PROFILE_FOLDER': 'To główny folder użytkownika (np. Obrazy lub Pulpit). Wybierz znajdujący się w nim folder jednej sesji.',
    'err-FOLDER_INSIDE_TRASH': 'Ten folder znajduje się w folderze kosza i nie można go użyć.',
    'err-FOLDER_CODE_FOLDER': 'Ten folder zawiera kod programu lub projekt („{marker}”), a nie sesję zdjęciową. Wybierz folder jednej sesji.',
    'err-FOLDER_PHOTO_CATALOG': 'Ten folder zawiera katalog lub bibliotekę zdjęć („{marker}”). Zmiana nazw lub przenoszenie plików zerwałoby ich powiązania w katalogu. Wybierz folder ze zdjęciami bez katalogu.',
    'err-FOLDER_NOT_CONFIRMED': 'Ten folder nie wygląda na jedną sesję. Najpierw zaznacz „Mam pewność” pod polem folderu.',
    'survey-title': '⚠️ To nie wygląda na jedną sesję zdjęciową',
    'survey-explain': 'Zmiana nazw lub przenoszenie plików w tym miejscu może pomieszać zdjęcia z wielu miejsc. Lepiej wybierz folder jednej sesji. Kontynuuj tylko, jeśli masz pewność.',
    'survey-sure': 'Mam pewność, że to folder jednej sesji zdjęciowej',
    'survey-MANY_SUBFOLDERS': 'Podfoldery: {n}',
    'survey-MANY_OTHER_FILES': 'Pliki, które nie są zdjęciami ani filmami: {n} ({percent}% wszystkich plików)',
    'survey-LONG_DATE_RANGE': 'Zdjęcia z {days} dni ({from} – {to})',
    'survey-MANY_SHOTS': 'Zdjęcia: {n}',
    'survey-TOO_MANY_FILES': 'Ponad {n} plików i folderów (sprawdzanie zatrzymało się na tej liczbie)',
    'err-BUSY': 'Inna operacja wciąż trwa. Poczekaj chwilę.',
    'err-PLAN_EXPIRED': 'Analiza jest nieaktualna. Kliknij ponownie Analizuj.',
    'err-PLAN_INVALID': 'Najpierw wykonaj analizę.',
    'err-CONFIRMATION_MISMATCH': 'Potwierdzenie się nie zgadza. Nic nie zostało zmienione.',
    'err-CHANGED_SINCE_ANALYSIS': 'Pliki w folderze zmieniły się po analizie. Nic nie zostało zmienione. Wykonaj analizę ponownie.',
    'err-NOTHING_TO_DO': 'Nie ma nic do zrobienia.',
    'err-FOLDER_CHOICE_INVALID': 'Tych folderów nie można użyć. Wybierz dwa różne foldery wewnątrz folderu sesji i spróbuj ponownie.',
    'err-SELECTION_INVALID': 'Lista odznaczonych plików nie zgadza się z analizą. Nic nie zostało zmienione. Wykonaj analizę ponownie.',
    'err-INVALID_PREFIX': 'Prefiks może zawierać tylko litery, cyfry, spacje oraz „-”, „_” i „.” i musi zaczynać się od litery lub cyfry.',
    'err-INVALID_START_NUMBER': 'Pierwszy numer musi być liczbą całkowitą od 0 do 9999999.',
    'err-FAILED_AND_REVERTED': 'Zmiana nazw nie powiodła się ({error}). Wszystkie zmiany zostały cofnięte, pliki mają swoje pierwotne nazwy.',
    'err-FAILED_REVERT_INCOMPLETE': 'Zmiana nazw nie powiodła się ({error}) i części plików nie udało się automatycznie przywrócić. Użyj ponownie przycisku Cofnij i sprawdź plik manifest.csv w folderze kosza.',
    'err-TRASH_NOT_FOUND': "W tym folderze nie ma jeszcze folderu kosza.",
    'err-NOTHING_TO_UNDO': 'Nie ma nic do cofnięcia.',
    'err-UNEXPECTED': 'Nieoczekiwany błąd: {message}',
    'err-generic': 'Błąd: {code}',

    'log-theme-dark': 'Przełączono na motyw ciemny.',
    'log-theme-light': 'Przełączono na motyw jasny.',
    'log-lang-pl': 'Przełączono język na polski.',
    'log-lang-en': 'Language switched to English.',
    'log-lang-cleared': "Po zmianie języka wyniki kroków zostały wyczyszczone. Wykonaj krok ponownie, aby je zobaczyć.",
    'log-console-cleared': 'Wyczyszczono dziennik.',
    'log-app-loaded': 'Orphan Raw Cleaner jest gotowy.',
    'log-app-welcome': 'Zacznij od wybrania folderu jednej sesji zdjęciowej.',
    'log-folder-select-cancel': 'Anulowano wybór folderu.',
    'log-folder-verify-success': 'Folder poprawny: {path}',
    'log-analyze-start': 'Analiza…',
    'log-cancelled': 'Anulowano. Nic nie zostało zmienione.',
    'log-split-success': 'Gotowe. Przeniesiono JPG: {jpg}, HEIF: {heif}, RAW: {raw}.',
    'log-cleanup-detected': 'Znaleziono osierocone RAW: {count}',
    'log-cleanup-none': 'Każdy plik RAW ma swój JPG/HEIF. Nie ma nic do przeniesienia.',
    'log-cleanup-success': 'Przeniesiono pliki RAW do folderu kosza ({count}): {path}',
    'log-rename-success': 'Gotowe. Zmieniono nazwy plików: {count}.',
    'log-rename-dirs': 'Przeniesiono puste foldery do folderu kosza: {n}.',
    'log-failures': 'Nie udało się przenieść plików: {n} (szczegóły w manifest.csv w folderze kosza):',
    'log-undo-success': 'Cofnięto operację: przywrócono pliki ({count}).',
    'log-undo-partial': 'Cofnięcie niepełne: przywrócono pliki ({count}), problemy ({n}):',
    'status-undo-missing': 'Nie znaleziono plików: {n}, np. JPG usuniętych podczas selekcji. Tylko ich nie dało się przywrócić. Szczegóły są w Historii poniżej (Pokaż szczegóły).',
    'log-undo-missing': 'Nie znaleziono plików ({n}), więc nie zostały przywrócone:',
    'problem-FILE_MISSING': 'brak pliku: {file}',
    'problem-ORIGINAL_OCCUPIED': 'pierwotne miejsce jest zajęte: {file}',
    'problem-other': '{code}: {file}',

    'stat-of': '{n} z {total}'
  }
};

function getLang() {
  const saved = localStorage.getItem('lang');
  if (saved === 'pl' || saved === 'en') return saved;
  return (navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

function t(key, params = {}) {
  const lang = getLang();
  // Singular (U22): when the number in the text ({n}, else {count}) is 1, a "key#one" text is used if
  // there is one. Only English needs these: the Polish texts are written as "Pliki: 3", which reads
  // correctly for any number.
  const amount = params.n !== undefined ? params.n : params.count;
  const one = Number(amount) === 1;
  const pick = table => table && ((one && table[key + '#one']) || table[key]);
  let msg = pick(TRANSLATIONS[lang]) || pick(TRANSLATIONS.en) || key;
  for (const [k, v] of Object.entries(params)) msg = msg.split(`{${k}}`).join(String(v));
  return msg;
}

/** Translation used as text (never as HTML): strips the few HTML entities/tags we use. */
function tText(key, params = {}) {
  // Values (file and folder names) are escaped first, so they always show exactly as written.
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safe = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === 'number' ? v : esc(v)]));
  const div = document.createElement('div');
  div.innerHTML = t(key, safe);
  return div.textContent;
}

function errorText(res) {
  if (!res) return t('err-UNEXPECTED', { message: '?' });
  const key = 'err-' + res.code;
  const params = { message: res.message || '', error: (res.details && res.details.error) || '', marker: (res.details && res.details.marker) || '' };
  return (TRANSLATIONS.en[key] ? t(key, params) : t('err-generic', { code: res.code }));
}

// -------------------------------------------------------------------------------------
// DOM HELPERS
// -------------------------------------------------------------------------------------
const $ = id => document.getElementById(id);

function el(tag, { cls, text, html } = {}) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  if (html !== undefined) node.innerHTML = html; // only for our own translation strings
  return node;
}

function show(node, visible, display = 'flex') {
  node.style.display = visible ? display : 'none';
}

/** A list of file names. File names are always inserted as text, never as HTML. */
function fileList(files, limit = LIST_LIMIT) {
  const ul = el('ul', { cls: 'file-list' });
  files.slice(0, limit).forEach(f => ul.appendChild(el('li', { text: f })));
  if (files.length > limit) ul.appendChild(el('li', { cls: 'more', text: t('more-files', { n: files.length - limit }) }));
  return ul;
}

function notice(container, kind, key, params) {
  const n = el('div', { cls: `notice ${kind}`, text: tText(key, params) });
  container.appendChild(n);
  return n;
}

function log(message, type = 'info') {
  const line = el('span', { cls: `console-line ${type}` });
  const time = new Date().toTimeString().split(' ')[0];
  line.textContent = `[${time}] ${message}`;
  $('console-output').appendChild(line);
  $('console-output').scrollTop = $('console-output').scrollHeight;
}

// -------------------------------------------------------------------------------------
// FEEDBACK INSIDE THE CARDS
// The Activity log is often below the visible area, so every result and error is also
// shown right where the user clicked. Text is always inserted as text, never as HTML.
// -------------------------------------------------------------------------------------

/** kind: success | error | warning | info | working. The first line is shown in bold. */
function setStatus(id, kind, lines, extraNodes = []) {
  const box = $(id);
  box.innerHTML = '';
  box.className = 'status-box ' + kind;
  if (kind === 'working') box.appendChild(el('span', { cls: 'spinner' }));
  const textWrap = el('div');
  lines.filter(Boolean).forEach((line, i) => textWrap.appendChild(el('p', { cls: i === 0 ? 'status-title' : '', text: line })));
  extraNodes.forEach(n => textWrap.appendChild(n));
  box.appendChild(textWrap);
  show(box, true, kind === 'working' ? 'flex' : 'block');
  markOutputs();
  // The card may reach below the window: bring the message into view.
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function clearStatus(...ids) {
  for (const id of ids) {
    $(id).innerHTML = '';
    show($(id), false);
  }
  markOutputs();
}

/** A step card gets a divider above its results only when something is shown there. */
function markOutputs() {
  document.querySelectorAll('.op-card').forEach(card => {
    const body = card.querySelector('.op-body');
    card.classList.toggle('has-output', [...body.children].some(c => c.offsetParent !== null));
  });
}

/** Shows an error both in the log and in the given status box. */
function fail(statusId, res) {
  const msg = errorText(res);
  log(msg, 'error');
  setStatus(statusId, 'error', [msg]);
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString(getLang() === 'pl' ? 'pl-PL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  } catch (e) {
    return iso;
  }
}

// -------------------------------------------------------------------------------------
// CONFIRMATION DIALOG
// Resolves to the confirmation value (true, or the typed text), or null if cancelled.
// -------------------------------------------------------------------------------------
function confirmDialog({ title, paragraphs = [], files = null, okLabel, typedCount = null, danger = true }) {
  return new Promise(resolve => {
    const modal = $('confirm-modal');
    const body = $('confirm-body');
    const ok = $('btn-confirm-ok');
    $('confirm-title').textContent = title;
    body.innerHTML = '';
    for (const p of paragraphs) {
      if (p instanceof Node) body.appendChild(p);
      else body.appendChild(el('p', { text: p }));
    }
    if (files && files.length) body.appendChild(fileList(files));

    let input = null;
    if (typedCount !== null) {
      const wrap = el('div', { cls: 'typed-confirm' });
      const label = el('label', { text: t('typed-confirm-label', { count: typedCount }) });
      input = el('input');
      input.type = 'text';
      input.autocomplete = 'off';
      label.htmlFor = input.id = 'typed-confirm-input';
      wrap.append(label, input);
      body.appendChild(wrap);
    }

    ok.textContent = okLabel;
    ok.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
    ok.disabled = typedCount !== null;
    if (input) input.addEventListener('input', () => { ok.disabled = input.value.trim() !== String(typedCount); });

    const returnFocus = document.activeElement;
    const close = value => {
      modal.style.display = 'none';
      if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
      ok.onclick = null;
      $('btn-confirm-cancel').onclick = null;
      $('btn-confirm-close').onclick = null;
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };
    const onKey = e => {
      if (e.key === 'Escape') close(null);
      if (e.key === 'Tab') trapFocus(e, modal);
    };
    ok.onclick = () => close(input ? input.value.trim() : true);
    $('btn-confirm-cancel').onclick = () => close(null);
    $('btn-confirm-close').onclick = () => close(null);
    document.addEventListener('keydown', onKey);

    modal.style.display = 'flex';
    (input || $('btn-confirm-cancel')).focus(); // the safe choice has focus by default
  });
}

/** Keeps the Tab key inside an open dialog. */
function trapFocus(e, modal) {
  const items = [...modal.querySelectorAll('button, input, select, a[href]')].filter(n => !n.disabled && n.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
}

// -------------------------------------------------------------------------------------
// REVIEW LIST: every file (or shot) of an analysis with a tick box. Unticked lines are left
// out of the operation. The main process only accepts lines that were in its own plan, and
// leaving lines out can only make an operation smaller.
// items: [{ id, label, detail? }]. File names are inserted as text, never as HTML.
// -------------------------------------------------------------------------------------
function renderReview(kind, items, hintKey, onChange) {
  const box = $(kind + '-review');
  box.innerHTML = '';
  const review = { items, excluded: new Set() };
  state.review[kind] = review;
  if (!items.length) { show(box, false); return; }

  const head = el('div', { cls: 'review-head' });
  const count = el('span', { cls: 'review-count' });
  count.setAttribute('aria-live', 'polite');
  const allBtn = el('button', { cls: 'btn btn-secondary btn-small', text: t('review-all') });
  const noneBtn = el('button', { cls: 'btn btn-secondary btn-small', text: t('review-none') });
  allBtn.dataset.review = 'all';
  noneBtn.dataset.review = 'none';
  const actions = el('div', { cls: 'review-actions' });
  actions.append(allBtn, noneBtn);
  head.append(count, actions);

  const list = el('ul', { cls: 'file-list review-list' });
  const boxes = [];
  let lastIndex = null;
  items.forEach((item, i) => {
    const li = el('li');
    const label = el('label', { cls: 'review-row' });
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.value = item.id;
    cb.addEventListener('click', e => {
      // Shift+click: give the whole range from the last clicked line the same state.
      if (e.shiftKey && lastIndex !== null && lastIndex !== i) {
        const [a, b] = lastIndex < i ? [lastIndex, i] : [i, lastIndex];
        for (let k = a; k <= b; k++) boxes[k].checked = cb.checked;
      }
      lastIndex = i;
      sync();
    });
    boxes.push(cb);
    label.appendChild(cb);
    label.appendChild(el('span', { cls: 'review-name', text: item.label }));
    if (item.detail) label.appendChild(el('span', { cls: 'review-detail', text: item.detail }));
    li.appendChild(label);
    list.appendChild(li);
  });

  const nothing = el('p', { cls: 'review-nothing', text: t('review-nothing') });
  const sync = () => {
    review.excluded = new Set(boxes.filter(b => !b.checked).map(b => b.value));
    boxes.forEach(b => b.closest('li').classList.toggle('unticked', !b.checked));
    count.textContent = t('review-count', { n: items.length - review.excluded.size, total: items.length });
    show(nothing, review.excluded.size === items.length, 'block');
    if (onChange) onChange(review.excluded);
    updateUI();
  };
  allBtn.addEventListener('click', () => { boxes.forEach(b => { b.checked = true; }); sync(); });
  noneBtn.addEventListener('click', () => { boxes.forEach(b => { b.checked = false; }); sync(); });

  box.append(el('p', { cls: 'review-title', text: t('review-title') }), el('p', { cls: 'review-hint', text: t(hintKey) }), head, list);
  if (items.length > 1) box.appendChild(el('p', { cls: 'review-hint', text: t('review-shift') }));
  box.appendChild(nothing);
  show(box, true, 'flex');
  sync();
}

/** Ids the user unticked (sent to the main process), and whether anything is still ticked. */
function excludedIds(kind) {
  const r = state.review[kind];
  return r ? [...r.excluded] : [];
}
function anyTicked(kind) {
  const r = state.review[kind];
  return !r || r.excluded.size < r.items.length;
}

/** A shot's files as one line: "DSC_1.jpg + DSC_1.ARW + DSC_1.xmp". */
const shotLabel = files => files.join('  +  ');

/** A summary total that follows the ticks: "12", or "10 of 12" once something is unticked (U21). */
function showTicked(id, excluded, ticked, total) {
  $(id).textContent = excluded.size === 0 ? String(total) : t('stat-of', { n: ticked, total });
}

// -------------------------------------------------------------------------------------
// STATE
// -------------------------------------------------------------------------------------
const state = {
  folder: null,       // validated working folder
  undoable: null,     // last operation that can be undone
  interrupted: false,
  survey: null,       // signs that the folder is not one photo shoot (from the main process)
  sure: false,        // the user ticked "I'm sure this is one shoot"
  busy: false,
  layout: null,       // U20: { alreadySplit, jpg: [folder names], raw } from the main process
  cleanupFolders: null, // U19: the user's own pick { jpg, raw } when the app could not tell
  plans: { rename: null, split: null, cleanup: null },
  // Review lists: { items, excluded: Set of unticked ids } per step
  review: { rename: null, split: null, cleanup: null }
};

function setBusy(busy) {
  state.busy = busy;
  document.body.style.cursor = busy ? 'progress' : '';
  updateUI();
}

function resetResults() {
  state.plans = { rename: null, split: null, cleanup: null };
  state.review = { rename: null, split: null, cleanup: null };
  for (const id of ['rename-results', 'split-results', 'cleanup-results', 'rename-review', 'split-review', 'cleanup-review']) show($(id), false);
  for (const id of ['rename-review', 'split-review', 'cleanup-review']) $(id).innerHTML = '';
  for (const id of ['rename-notices', 'split-notices', 'cleanup-notices']) $(id).innerHTML = '';
  for (const id of ['btn-execute-rename', 'btn-execute-split', 'btn-execute-cleanup']) show($(id), false);
  clearStatus('rename-status', 'split-status', 'cleanup-status', 'history-status');
}

/** True when the folder looks like more than one shoot and the user has not confirmed it yet. */
function needsSure() {
  return !!(state.folder && state.survey && state.survey.reasons.length && !state.sure);
}

function formatDay(ms) {
  try {
    return new Date(ms).toLocaleDateString(getLang() === 'pl' ? 'pl-PL' : 'en-GB', { dateStyle: 'medium' });
  } catch (e) {
    return String(ms);
  }
}

/** The red "doesn't look like one shoot" box under the folder field. */
function renderSurvey() {
  const reasons = (state.folder && state.survey && state.survey.reasons) || [];
  show($('folder-survey'), reasons.length > 0, 'block');
  const list = $('survey-reasons');
  list.innerHTML = '';
  for (const r of reasons) {
    const params = { ...r, from: r.from ? formatDay(r.from) : '', to: r.to ? formatDay(r.to) : '' };
    if (typeof params.n === 'number') params.n = params.n.toLocaleString(getLang() === 'pl' ? 'pl-PL' : 'en-GB');
    list.appendChild(el('li', { text: t('survey-' + r.code, params) }));
  }
  $('survey-sure').checked = state.sure;
  $('survey-sure').disabled = state.busy;
}

function updateUI() {
  const ready = !!state.folder && !state.busy && !needsSure();
  renderSurvey();
  // The steps appear only once a folder has been accepted.
  document.body.classList.toggle('folder-ready', !!state.folder);
  $('btn-select-folder').disabled = state.busy;
  $('btn-verify-path').disabled = state.busy;
  $('btn-lang-toggle').disabled = state.busy;
  // Once orphans are found, "Move to trash" (red) is the next step: "Find" steps back to a plain button.
  const found = !!(state.plans.cleanup && state.plans.cleanup.canExecute);
  $('btn-analyze-cleanup').classList.toggle('btn-primary', !found);
  $('btn-analyze-cleanup').classList.toggle('btn-secondary', found);
  show($('path-verified-badge'), !!state.folder && !needsSure(), 'inline-block');
  for (const id of ['btn-analyze-rename', 'btn-analyze-split', 'btn-analyze-cleanup']) $(id).disabled = !ready;
  // U20: nothing for Split to do, so "Already split" takes the place of Analyze.
  const already = !!(state.layout && state.layout.alreadySplit);
  $('btn-analyze-split').style.display = already ? 'none' : '';
  show($('split-already'), already);
  $('split-already-detail').textContent = already ? t('split-already-detail', { folders: [...state.layout.jpg, state.layout.raw].join(' · ') }) : '';

  $('btn-execute-rename').disabled = !ready || !state.plans.rename || !state.plans.rename.canExecute || !$('rename-prefix').value.trim() || !anyTicked('rename');
  $('btn-execute-split').disabled = !ready || !state.plans.split || !state.plans.split.canExecute || !anyTicked('split');
  $('btn-execute-cleanup').disabled = !ready || !state.plans.cleanup || !state.plans.cleanup.canExecute || !anyTicked('cleanup');
  for (const kind of ['rename', 'split', 'cleanup']) {
    $(kind + '-review').querySelectorAll('input, button').forEach(n => { n.disabled = state.busy; });
  }

  // Undo / history bar
  const u = state.undoable;
  show($('history-bar'), !!state.folder && !!u);
  if (u) {
    const key = u.status === 'undo-partial' ? 'history-last-partial' : 'history-last';
    $('history-text').innerHTML = '';
    // Build safely: the translation has markup, the values are plain text.
    const tmp = el('span', { html: t(key, { op: '\u0001', count: u.fileCount, date: '\u0002' }) });
    tmp.innerHTML = tmp.innerHTML.replace('\u0001', escapeHtml(t('op-' + u.operation))).replace('\u0002', escapeHtml(formatDate(u.createdAt)));
    $('history-text').appendChild(tmp);
  }
  $('btn-undo').disabled = state.busy || !u;
  $('btn-open-trash').disabled = state.busy;
  show($('interrupted-banner'), !!state.folder && state.interrupted, 'block');
  markOutputs();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * Runs one request to the main process. While it runs, the clicked button shows a spinner
 * and the card shows "Working…", so long operations never look frozen.
 */
async function call(fn, { button = null, statusId = null } = {}) {
  setBusy(true);
  if (button) { button.classList.add('is-working'); button.setAttribute('aria-busy', 'true'); }
  if (statusId) setStatus(statusId, 'working', [t('status-working')]);
  try {
    return await fn();
  } catch (err) {
    log(t('err-UNEXPECTED', { message: err.message }), 'error');
    return { ok: false, code: 'UNEXPECTED', message: err.message };
  } finally {
    if (button) { button.classList.remove('is-working'); button.removeAttribute('aria-busy'); }
    if (statusId) clearStatus(statusId);
    setBusy(false);
  }
}

// -------------------------------------------------------------------------------------
// FOLDER
// -------------------------------------------------------------------------------------
async function refreshFolderState() {
  if (!state.folder) return;
  const res = await window.api.checkFolder(state.folder);
  if (res.ok) {
    state.undoable = res.undoable;
    state.interrupted = !!res.interrupted;
    state.layout = res.layout || null;
    state.survey = res.survey || null;
    state.sure = !!res.sure;
  }
  updateUI();
}

async function onSureChanged() {
  const box = $('survey-sure');
  if (!box.checked) {
    // Unticking is always allowed; the steps lock again.
    state.sure = false;
    resetResults();
    await window.api.confirmOneShoot(state.folder, false);
    updateUI();
    return;
  }
  const res = await call(() => window.api.confirmOneShoot(state.folder, true));
  if (!res.ok) {
    box.checked = false;
    return fail('folder-status', res);
  }
  state.sure = true;
  log(t('survey-sure'), 'warning');
  updateUI();
}

async function selectFolder() {
  const res = await call(() => window.api.selectFolder());
  if (!res.ok) return fail('folder-status', res);
  if (res.cancelled) return log(t('log-folder-select-cancel'), 'system');
  $('folder-path').value = res.folderPath;
  await verifyFolder();
}

async function verifyFolder() {
  resetResults();
  state.folder = null;
  state.undoable = null;
  state.interrupted = false;
  state.survey = null;
  state.sure = false;
  state.layout = null;
  state.cleanupFolders = null;
  clearStatus('folder-status');
  const res = await call(() => window.api.checkFolder($('folder-path').value), { button: $('btn-verify-path') });
  if (!res.ok) {
    fail('folder-status', res);
    updateUI();
    return;
  }
  state.folder = res.resolved;
  state.undoable = res.undoable;
  state.interrupted = !!res.interrupted;
  state.layout = res.layout || null;
  state.survey = res.survey || null;
  state.sure = !!res.sure;
  $('folder-path').value = res.resolved;
  log(t('log-folder-verify-success', { path: res.resolved }), 'success');
  // "Gather photos from subfolders" is off by default when there are more than a few subfolders.
  const subfolders = (res.survey && res.survey.stats && res.survey.stats.subfolders) || 0;
  $('rename-merge').checked = subfolders <= 3;
  if (needsSure()) {
    log(t('survey-title'), 'warning');
    $('folder-survey').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  updateUI();
}

// -------------------------------------------------------------------------------------
// STEP 1: RENAME
// -------------------------------------------------------------------------------------
async function analyzeRename() {
  resetResults();
  log(t('log-analyze-start'), 'system');
  const res = await call(() => window.api.analyzeRename(state.folder), { button: $('btn-analyze-rename'), statusId: 'rename-status' });
  if (!res.ok) return fail('rename-status', res);
  state.plans.rename = res;

  $('rename-pairs-count').textContent = res.pairs;
  $('rename-single-jpg-count').textContent = res.keeperOnly;
  $('rename-single-arw-count').textContent = res.rawOnly;
  $('rename-sidecar-count').textContent = res.sidecarCount;
  $('rename-total-groups').textContent = res.totalGroups;
  show($('rename-results'), true);

  const box = $('rename-notices');
  res.blockers.forEach(b => notice(box, 'danger', 'block-' + b));
  if (res.leftoverTemps) notice(box, 'warning', 'notice-leftover-temps', { n: res.leftoverTemps, suffix: '.orc-tmp' });
  if (res.pairedByTime) notice(box, 'info', 'notice-paired-by-time', { n: res.pairedByTime });
  if (res.rawOnly) notice(box, 'info', 'notice-raw-only', { n: res.rawOnly });
  if (res.canExecute) {
    renderReview('rename', (res.shots || []).map(s => ({ id: s.id, label: shotLabel(s.files) })), 'review-hint-rename',
      excluded => showTicked('rename-total-groups', excluded, res.totalGroups - excluded.size, res.totalGroups));
  }
  show($('btn-execute-rename'), res.canExecute);
  updateUI();
}

async function executeRename() {
  const plan = state.plans.rename;
  if (!plan) return;
  const options = {
    prefix: $('rename-prefix').value.trim(),
    startNumber: Number($('rename-start').value),
    sortOrder: $('rename-sort').value,
    merge: $('rename-merge').checked,
    exclude: excludedIds('rename')
  };
  const prep = await call(() => window.api.prepareRename(plan.planId, options), { button: $('btn-execute-rename'), statusId: 'rename-status' });
  if (!prep.ok) return fail('rename-status', prep);

  if (!prep.canExecute) {
    if (prep.conflictCount) {
      log(tText('notice-conflicts'), 'error');
      prep.conflicts.forEach(c => log('  ' + c.file, 'error'));
      setStatus('rename-status', 'error', [tText('notice-conflicts')], [fileList(prep.conflicts.map(c => c.file))]);
      await confirmDialog({
        title: t('confirm-rename-title'),
        paragraphs: [tText('notice-conflicts')],
        files: prep.conflicts.map(c => c.file),
        okLabel: 'OK',
        danger: false
      });
    } else {
      log(t('err-NOTHING_TO_DO'), 'warning');
      setStatus('rename-status', 'info', [t('err-NOTHING_TO_DO')]);
    }
    return;
  }

  const preview = prep.preview.map(p => `${p.from}  →  ${p.to}`);
  const paragraphs = [];
  if (options.merge) paragraphs.push(t('confirm-rename-merge'));
  if (options.merge && prep.fromFolders) paragraphs.push(t('confirm-rename-from-folders', { n: prep.fromFolders }));
  if (prep.unchanged) paragraphs.push(tText('notice-unchanged', { n: prep.unchanged }));
  if (prep.skipped) paragraphs.push(t('confirm-left-out-shots', { n: prep.skipped }));
  paragraphs.push(t('confirm-catalog'));
  paragraphs.push(t('confirm-rename-undo'));
  paragraphs.push(t('confirm-rename-text', { count: prep.total }));
  const confirmation = await confirmDialog({
    title: t('confirm-rename-title'),
    paragraphs,
    files: preview.length < prep.total ? [...preview, t('more-files', { n: prep.total - preview.length })] : preview,
    okLabel: t('confirm-rename-ok', { count: prep.total }),
    typedCount: prep.requiresTypedConfirmation ? prep.total : null,
    danger: false // red is kept for Cleanup only
  });
  if (confirmation === null) return cancelled('rename-status');

  const res = await call(() => window.api.executeRename(prep.prepareId, confirmation), { button: $('btn-execute-rename'), statusId: 'rename-status' });
  resetResults();
  if (!res.ok) {
    fail('rename-status', res);
  } else {
    log(t('log-rename-success', { count: res.renamed }), 'success');
    if (options.exclude.length) log(t('log-left-out', { n: options.exclude.length }), 'info');
    const dirs = res.movedDirs && res.movedDirs.length ? t('log-rename-dirs', { n: res.movedDirs.length }) : null;
    if (dirs) log(dirs, 'info');
    setStatus('rename-status', 'success', [t('log-rename-success', { count: res.renamed }), dirs, t('status-rename-next')]);
  }
  await refreshFolderState();
}

// -------------------------------------------------------------------------------------
// STEP 2: SPLIT
// -------------------------------------------------------------------------------------
async function analyzeSplit() {
  resetResults();
  log(t('log-analyze-start'), 'system');
  const res = await call(() => window.api.analyzeSplit(state.folder), { button: $('btn-analyze-split'), statusId: 'split-status' });
  if (!res.ok) return fail('split-status', res);
  state.plans.split = res;

  $('split-jpg-count').textContent = res.jpgCount;
  $('split-heif-count').textContent = res.heifCount;
  $('split-arw-count').textContent = res.rawCount;
  $('split-sidecar-count').textContent = res.sidecarCount;
  $('split-total-count').textContent = res.total;
  show($('split-results'), true);

  const box = $('split-notices');
  res.blockers.forEach(b => {
    notice(box, 'danger', 'block-' + b);
    if (b === 'NAME_CONFLICTS') box.appendChild(fileList(res.conflicts));
  });
  if (res.total === 0 && res.blockers.length === 0) {
    log(t('err-NOTHING_TO_DO'), 'warning');
    setStatus('split-status', 'info', [t('err-NOTHING_TO_DO')]);
  }
  if (res.requiresTypedConfirmation) notice(box, 'warning', 'notice-LARGE_OPERATION');
  if (res.canExecute) {
    renderReview('split', (res.shots || []).map(s => ({ id: s.id, label: shotLabel(s.files) })), 'review-hint-split', excluded => {
      const ticked = (res.shots || []).filter(s => !excluded.has(s.id)).reduce((n, s) => n + s.files.length, 0);
      showTicked('split-total-count', excluded, ticked, res.total);
    });
  }
  show($('btn-execute-split'), res.canExecute);
  updateUI();
}

async function executeSplit() {
  const plan = state.plans.split;
  if (!plan) return;
  const exclude = excludedIds('split');
  const skip = new Set(exclude);
  const count = (plan.shots || []).filter(s => !skip.has(s.id)).reduce((n, s) => n + s.files.length, 0);
  const paragraphs = [t('confirm-split-text', { count })];
  if (exclude.length) paragraphs.push(t('confirm-left-out-shots', { n: exclude.length }));
  paragraphs.push(t('confirm-catalog'));
  const confirmation = await confirmDialog({
    title: t('confirm-split-title'),
    paragraphs,
    okLabel: t('confirm-split-ok', { count }),
    typedCount: plan.requiresTypedConfirmation ? count : null,
    danger: false
  });
  if (confirmation === null) return cancelled('split-status');

  const res = await call(() => window.api.executeSplit(plan.planId, confirmation, exclude), { button: $('btn-execute-split'), statusId: 'split-status' });
  resetResults();
  if (!res.ok) {
    fail('split-status', res);
  } else {
    const done = t('log-split-success', { jpg: res.movedJpg, heif: res.movedHeif, raw: res.movedRaw });
    log(done, 'success');
    if (res.skipped) log(t('log-left-out', { n: res.skipped }), 'info');
    logFailures(res.failures);
    const failed = res.failures && res.failures.length;
    setStatus('split-status', failed ? 'warning' : 'success',
      [done, failed ? t('status-failures', { n: res.failures.length }) : null, t('status-split-next')]);
  }
  await refreshFolderState();
}

// -------------------------------------------------------------------------------------
// STEP 3: CLEANUP
// -------------------------------------------------------------------------------------
async function analyzeCleanup() {
  resetResults();
  log(t('log-analyze-start'), 'system');
  // The user's own folder pick (U19) is reused until another session folder is chosen.
  const folders = state.cleanupFolders;
  const res = await call(() => window.api.analyzeCleanup(state.folder, folders), { button: $('btn-analyze-cleanup'), statusId: 'cleanup-status' });
  if (!res.ok) {
    if (res.code === 'FOLDER_CHOICE_INVALID') state.cleanupFolders = null; // e.g. a folder was renamed: ask again
    return fail('cleanup-status', res);
  }
  state.plans.cleanup = res;

  const box = $('cleanup-notices');
  res.blockers.forEach(b => {
    if (b === 'FOLDERS_UNCLEAR') renderFolderPicker(box, res.pickFolders);
    else notice(box, 'danger', 'block-' + b);
  });

  if (!['NO_KEEPER_FOLDER', 'NO_RAW_FOLDER', 'FOLDERS_UNCLEAR'].some(b => res.blockers.includes(b))) {
    if (res.folders && res.folders.source !== 'name') {
      notice(box, 'info', 'notice-folders-used', { jpg: res.folders.keepers.join(', '), raw: res.folders.raw });
    }
    $('cleanup-jpg-count').textContent = res.keeperCount;
    $('cleanup-arw-count').textContent = res.rawCount;
    $('cleanup-orphaned-count').textContent = res.orphans.length;
    show($('cleanup-results'), true);

    if (res.orphans.length) {
      const withXmp = new Set((res.sidecarOwners || []).flat());
      renderReview('cleanup', res.orphans.map(rel => ({ id: rel, label: rel, detail: withXmp.has(rel) ? t('review-xmp') : '' })), 'review-hint-cleanup');
      log(t('log-cleanup-detected', { count: res.orphans.length }), 'warning');
    } else if (!res.blockers.length) {
      log(t('log-cleanup-none'), 'success');
      setStatus('cleanup-status', 'success', [t('log-cleanup-none')]);
    }
    const percent = res.rawCount ? Math.round((res.orphans.length / res.rawCount) * 100) : 0;
    const kept = res.keptByKeeperElsewhere || [];
    (res.warnings || []).forEach(w => {
      const info = w === 'RAW_OUTSIDE_RAW_FOLDER' || w === 'KEEPER_OUTSIDE_JPG_FOLDER';
      notice(box, info ? 'info' : 'warning', 'notice-' + w, {
        percent,
        n: w === 'KEEPER_OUTSIDE_JPG_FOLDER' ? kept.length : res.rawElsewhere,
        raw: (res.folders && res.folders.raw) || 'RAW',
        jpg: (res.folders && (res.folders.jpg || res.folders.heif)) || 'JPG'
      });
      if (w === 'KEEPER_OUTSIDE_JPG_FOLDER') box.appendChild(fileList(kept.map(k => `${k.raw}  ←  ${k.keeper}`)));
    });
    if (res.rescuedByTime) notice(box, 'info', 'notice-rescued', { n: res.rescuedByTime });
  }
  show($('btn-execute-cleanup'), res.canExecute);
  updateUI();
}

/** U19: two dropdowns to pick the JPG and the RAW folder when the app can't tell. */
function renderFolderPicker(box, pick) {
  const wrap = el('div', { cls: 'notice info folder-pick' });
  wrap.id = 'cleanup-folder-pick';
  wrap.appendChild(el('p', { text: t('block-FOLDERS_UNCLEAR') }));
  const last = state.cleanupFolders || {};
  const selects = {};
  const row = el('div', { cls: 'folder-pick-row' });
  for (const [kind, label] of [['jpg', 'pick-jpg-label'], ['raw', 'pick-raw-label']]) {
    const group = el('div', { cls: 'form-group' });
    const lab = el('label', { cls: 'form-label', text: t(label) });
    const sel = el('select');
    lab.htmlFor = sel.id = 'pick-' + kind;
    const none = el('option', { text: t('pick-choose') });
    none.value = '';
    sel.appendChild(none);
    for (const name of pick.subfolders) {
      const o = el('option', { text: name }); // folder names always as text
      o.value = name;
      sel.appendChild(o);
    }
    const pre = last[kind] || pick.suggested[kind];
    if (pre && pick.subfolders.includes(pre)) sel.value = pre;
    group.append(lab, sel);
    row.appendChild(group);
    selects[kind] = sel;
  }
  wrap.appendChild(row);
  const btn = el('button', { cls: 'btn btn-primary', text: t('pick-use-btn') });
  btn.id = 'btn-pick-folders';
  const sync = () => { btn.disabled = state.busy || !selects.jpg.value || !selects.raw.value || selects.jpg.value === selects.raw.value; };
  selects.jpg.addEventListener('change', sync);
  selects.raw.addEventListener('change', sync);
  sync();
  btn.addEventListener('click', () => {
    state.cleanupFolders = { jpg: selects.jpg.value, raw: selects.raw.value };
    analyzeCleanup();
  });
  wrap.appendChild(btn);
  box.appendChild(wrap);
}

async function executeCleanup() {
  const plan = state.plans.cleanup;
  if (!plan) return;
  const exclude = excludedIds('cleanup');
  const skip = new Set(exclude);
  const chosen = plan.orphans.filter(rel => !skip.has(rel));
  // Same rule as the main process: a .xmp file moves only if none of its RAWs was unticked.
  const sidecars = (plan.sidecarOwners || []).filter(owners => owners.every(o => !skip.has(o))).length;
  const paragraphs = [t('confirm-cleanup-text', { count: chosen.length, trash: TRASH_NAME })];
  if (plan.folders && plan.folders.source !== 'name') {
    paragraphs.push(t('confirm-cleanup-folders', { raw: plan.folders.raw, jpg: plan.folders.keepers.join(', ') }));
  }
  if (sidecars) paragraphs.push(t('confirm-cleanup-sidecars', { n: sidecars }));
  if (exclude.length) paragraphs.push(t('confirm-left-out-cleanup', { n: exclude.length }));
  const percent = plan.rawCount ? Math.round((plan.orphans.length / plan.rawCount) * 100) : 0;
  if ((plan.warnings || []).includes('HIGH_ORPHAN_RATIO')) {
    paragraphs.push(el('div', { cls: 'notice warning', text: tText('notice-HIGH_ORPHAN_RATIO', { percent }) }));
  }
  const confirmation = await confirmDialog({
    title: t('confirm-cleanup-title'),
    paragraphs,
    files: chosen,
    okLabel: t('confirm-cleanup-ok', { count: chosen.length }),
    typedCount: plan.requiresTypedConfirmation ? chosen.length : null
  });
  if (confirmation === null) return cancelled('cleanup-status');

  const res = await call(() => window.api.executeCleanup(plan.planId, confirmation, exclude), { button: $('btn-execute-cleanup'), statusId: 'cleanup-status' });
  resetResults();
  if (!res.ok) {
    fail('cleanup-status', res);
  } else {
    log(t('log-cleanup-success', { count: res.moved, path: res.batchDir }), 'success');
    if (res.skipped) log(t('log-left-out', { n: res.skipped }), 'info');
    logFailures(res.failures);
    const failed = res.failures && res.failures.length;
    const openBtn = el('button', { cls: 'btn btn-secondary', text: t('open-trash-btn') });
    openBtn.id = 'btn-status-open-trash';
    openBtn.addEventListener('click', openTrash);
    setStatus('cleanup-status', failed ? 'warning' : 'success', [
      t('status-cleanup-done', { count: res.moved }),
      failed ? t('status-failures', { n: res.failures.length }) : null,
      t('status-cleanup-next', { trash: TRASH_NAME })
    ], [openBtn]);
  }
  await refreshFolderState();
}

function cancelled(statusId) {
  log(t('log-cancelled'), 'system');
  setStatus(statusId, 'info', [t('log-cancelled')]);
}

function logFailures(failures) {
  if (!failures || !failures.length) return;
  log(t('log-failures', { n: failures.length }), 'error');
  failures.slice(0, 50).forEach(f => log(`  ${f.file} (${f.code})`, 'error'));
}

// -------------------------------------------------------------------------------------
// UNDO
// -------------------------------------------------------------------------------------
async function undoLast() {
  const u = state.undoable;
  if (!u || !state.folder) return;
  const confirmation = await confirmDialog({
    title: t('confirm-undo-title'),
    paragraphs: [t('confirm-undo-text', { op: t('op-' + u.operation), date: formatDate(u.createdAt), count: u.fileCount })],
    okLabel: t('confirm-undo-ok'),
    danger: false
  });
  if (confirmation === null) return log(t('log-cancelled'), 'system');

  resetResults();
  const res = await call(() => window.api.undoLast(state.folder, u.batch), { button: $('btn-undo'), statusId: 'history-status' });
  if (!res.ok) {
    fail('history-status', res);
  } else if (res.undoOk) {
    log(t('log-undo-success', { count: res.restored }), 'success');
    setStatus('history-status', 'success', [t('log-undo-success', { count: res.restored })]);
  } else if (res.finished) {
    // A14: only files that exist nowhere (e.g. culled JPGs) are missing. The operation is finished,
    // and the next Undo goes to the older operation.
    log(t('log-undo-success', { count: res.restored }), 'success');
    log(t('log-undo-missing', { n: res.problems.length }), 'info');
    res.problems.slice(0, 50).forEach(p => log('  ' + p.file, 'info'));
    setStatus('history-status', 'success', [t('log-undo-success', { count: res.restored }), t('status-undo-missing', { n: res.problems.length })]);
  } else {
    log(t('log-undo-partial', { count: res.restored, n: res.problems.length }), 'warning');
    setStatus('history-status', 'warning', [t('log-undo-partial', { count: res.restored, n: res.problems.length }), t('status-see-log')]);
    res.problems.slice(0, 50).forEach(p => {
      const key = TRANSLATIONS.en['problem-' + p.code] ? 'problem-' + p.code : 'problem-other';
      log('  ' + t(key, { file: p.file, code: p.code }), 'warning');
    });
  }
  await refreshFolderState();
}

async function openTrash() {
  if (!state.folder) return;
  const res = await window.api.openTrash(state.folder);
  if (!res.ok) {
    log(errorText(res), 'warning');
    setStatus('history-status', 'warning', [errorText(res)]);
  }
}

// -------------------------------------------------------------------------------------
// LANGUAGE, THEME, ABOUT
// -------------------------------------------------------------------------------------
function getAboutModalContent(lang) {
  if (lang === 'pl') {
    return `
      <h4>Do czego służy</h4>
      <p>Orphan Raw Cleaner pomaga fotografującym w formacie RAW + JPG (lub HEIF). Selekcję robisz na lekkich plikach JPG/HEIF, a program znajduje pliki RAW, których JPG/HEIF usunięto, i odkłada je na bok. W programie „JPG” oznacza zawsze JPG lub HEIF. Obsługiwane formaty RAW: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus/OM System (ORF) i DNG. Inne typy plików nigdy nie są ruszane.</p>

      <h4>Jak to działa</h4>
      <ol>
        <li><strong>Zmiana nazw (krok 1, opcjonalny)</strong>: każde zdjęcie w folderze i jego podfolderach dostaje nazwę z Twoim prefiksem i numerem (np. Ślub_1.jpg + Ślub_1.arw + Ślub_1.xmp), więc nazwy z kilku aparatów lub kart się nie powtarzają. Kolejność wg czasu wykonania bierze datę z EXIF, a gdy jej brak, datę pliku. Opcja „Zbierz zdjęcia z podfolderów” przenosi wszystko do wybranego folderu; puste foldery trafiają do folderu kosza.</li>
        <li><strong>Rozdziel JPG / RAW (krok 2, opcjonalny)</strong>: pliki leżące bezpośrednio w folderze trafiają do podfolderów <code>JPG</code>, <code>HEIF</code> i <code>RAW</code> (pliki .xmp razem ze swoimi RAW). Jeśli jakaś nazwa jest już zajęta, nic nie zostanie przeniesione. Rozdzielasz pliki samodzielnie? Pomiń krok 2. Nazwy folderów są dowolne (np. <code>JPEG</code> i <code>NEF</code>): program szuka jednego folderu tylko z plikami RAW i folderu tylko z JPG/HEIF, a gdy nie ma pewności, pyta, które wybrać.</li>
        <li><strong>Selekcja</strong>: otwórz folder <code>JPG</code> (lub <code>HEIF</code>) w dowolnej przeglądarce zdjęć i usuń nieudane ujęcia.</li>
        <li><strong>Sprzątanie osieroconych RAW (krok 3)</strong>: program sprawdza pliki w folderze <code>RAW</code> i przenosi do folderu <code>${TRASH_NAME}</code> każdy RAW, który nie ma JPG/HEIF o tej samej nazwie. RAW zostaje, jeśli JPG/HEIF o jego nazwie leży gdziekolwiek w folderze (np. w <code>Selects</code>) albo jeśli JPG o innej nazwie zrobiono w tej samej chwili. Zdjęcia, które od początku miały tylko RAW, też zostaną przeniesione, więc przed potwierdzeniem sprawdź listę.</li>
        <li>Sprawdź wynik. Gdy masz pewność, sam usuń folder <code>${TRASH_NAME}</code>.</li>
      </ol>

      <h4>Bezpieczeństwo Twoich zdjęć</h4>
      <ul>
        <li><strong>Nic nie jest kasowane</strong>: pliki są tylko przenoszone, nigdy nadpisywane, do folderu <code>${TRASH_NAME}</code> wewnątrz wybranego folderu. Przenoszone są tylko zdjęcia i ich pliki .xmp; filmy i inne pliki zostają na miejscu.</li>
        <li><strong>Cofnij</strong>: zanim jakikolwiek plik zostanie przeniesiony, każdy krok zapisuje dokładną listę zmian (manifest.json i manifest.csv). Przycisk Cofnij przywraca pliki, zaczynając od ostatniego kroku, także po awarii lub braku prądu. Działa, dopóki istnieje folder kosza: jego usunięcie jest ostateczne.</li>
        <li><strong>Najpierw analiza i potwierdzenie</strong>: program pokazuje, co zmieni, i nic nie robi bez Twojego potwierdzenia. Przy dużych zmianach trzeba wpisać liczbę plików.</li>
        <li><strong>Ty decydujesz, co zostanie przeniesione</strong>: po analizie każde ujęcie (lub RAW) ma pole do zaznaczenia. Odznacz to, co ma zostać na miejscu.</li>
        <li><strong>Sprawdzanie folderu</strong>: nie można wybrać całego dysku, folderów systemowych ani głównych folderów użytkownika, folderów z kodem ani folderów z katalogiem Lightroom lub sesją Capture One. Folder, który nie wygląda na jedną sesję, wymaga dodatkowego zaznaczenia „Mam pewność”.</li>
        <li><strong>Blokady bezpieczeństwa</strong>: sprzątanie jest zablokowane, gdy folder JPG jest pusty, a jeśli coś w folderze zmieniło się po analizie, nic się nie dzieje.</li>
        <li><strong>Zdjęcia pozostają nienaruszone</strong>: program odczytuje z nich tylko datę wykonania. Jeśli używasz Lightroom lub Capture One, zmieniaj nazwy i rozdzielaj pliki przed importem, inaczej katalog straci powiązania z plikami.</li>
        <li><strong>Prywatność</strong>: program działa wyłącznie na Twoim komputerze. Nie łączy się z internetem, nie ma kont ani telemetrii.</li>
        <li><strong>Otwarty kod</strong>: kod źródłowy jest publiczny na GitHubie.</li>
      </ul>
      <p>Zawsze miej kopię zapasową zdjęć, zanim użyjesz jakiegokolwiek programu, który przenosi pliki.</p>

      <h4>Pytania i odpowiedzi</h4>
      <p>Cofanie, katalogi, awarie, foldery w chmurze, ostrzeżenie Windows i więcej: <a href="${FAQ_URL}" target="_blank" rel="noopener">przeczytaj FAQ</a> (po angielsku).</p>

      <h4>Aktualizacje</h4>
      <p>Program nigdy sam nie sprawdza aktualizacji. Twoja wersja jest podana na dole okna. <a href="${UPDATES_URL}" target="_blank" rel="noopener">Sprawdź najnowszą wersję na Gumroad</a> (strona otworzy się w przeglądarce). Jeśli jest nowsza, pobierz ją tak jak za pierwszym razem (możesz wpisać 0) i zainstaluj na starą. Twoje ustawienia zostaną. Jeśli program pochodzi z Gumroad, dostaniesz też e-mail, gdy pojawi się nowa wersja.</p>

      <h4>O autorze</h4>
      <p>Autor: Kacper Rogósz. Stworzyłem ten program na własny użytek, do porządkowania moich sesji zdjęciowych. Nie jestem zawodowym programistą. Program powstał przy pomocy asystentów AI do programowania. Udostępniam go za darmo z nadzieją, że przyda się innym fotografom. Program jest dostarczany „tak jak jest”, bez żadnej gwarancji (licencja MIT). Korzystasz z niego na własną odpowiedzialność.</p>

      <h4>Zgłaszanie błędów i pomysłów</h4>
      <p>Masz błąd do zgłoszenia lub pomysł? Napisz na GitHubie (potrzebne jest darmowe konto): <a href="${BUG_REPORT_URL}" target="_blank" rel="noopener">github.com/kacperrogosz/orphan-raw-cleaner/issues</a>. Nie masz konta na GitHubie? Napisz e-mail: <a href="mailto:${CONTACT_EMAIL}" target="_blank" rel="noopener">${CONTACT_EMAIL}</a></p>
    `;
  }
  return `
    <h4>What it does</h4>
    <p>Orphan Raw Cleaner helps photographers who shoot RAW + JPG (or HEIF). You cull using the lightweight JPG/HEIF files, and the app finds the RAW files whose JPG/HEIF you deleted and sets them aside. In the app, "JPG" always means JPG or HEIF. Supported RAW formats: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus/OM System (ORF) and DNG. Other file types are never touched.</p>

    <h4>How it works</h4>
    <ol>
      <li><strong>Rename (step 1, optional)</strong>: every photo in the folder and its subfolders gets your prefix plus a number (e.g. Wedding_1.jpg + Wedding_1.arw + Wedding_1.xmp), so names from several cameras or cards never clash. "By capture time" uses the EXIF date, or the file date if there is none. "Gather photos from subfolders" moves everything into the chosen folder; folders left empty go to the trash folder.</li>
      <li><strong>Split JPG / RAW (step 2, optional)</strong>: files lying directly in the folder are moved into <code>JPG</code>, <code>HEIF</code> and <code>RAW</code> subfolders (.xmp files go with their RAW). If any name is already taken, nothing is moved. Splitting by hand? Skip step 2. Any folder names work (e.g. <code>JPEG</code> and <code>NEF</code>): the app looks for one folder with only RAW files and a folder with only JPG/HEIF files, and asks you to pick when it isn't sure.</li>
      <li><strong>Cull</strong>: open the <code>JPG</code> (or <code>HEIF</code>) folder in any photo viewer and delete the shots you don't want.</li>
      <li><strong>Clean up orphaned RAWs (step 3)</strong>: the app checks the files in the <code>RAW</code> folder and moves each RAW without a JPG/HEIF of the same name to the <code>${TRASH_NAME}</code> folder. A RAW is kept if a JPG/HEIF with its name is anywhere in the folder (for example in <code>Selects</code>), or if a JPG with a different name was shot at the same moment. Shots that only ever had a RAW are moved too, so check the list before you confirm.</li>
      <li>Check the result. Once you're sure, delete the <code>${TRASH_NAME}</code> folder yourself.</li>
    </ol>

    <h4>Keeping your photos safe</h4>
    <ul>
      <li><strong>Nothing is deleted</strong>: files are only moved, never overwritten, into the <code>${TRASH_NAME}</code> folder inside the folder you chose. Only photos and their .xmp files are moved; videos and other files stay where they are.</li>
      <li><strong>Undo</strong>: before any file moves, every step saves an exact list of changes (manifest.json and manifest.csv). Undo puts files back, newest step first, even after a crash or power cut. It works as long as the trash folder exists: deleting it is final.</li>
      <li><strong>Analyze and confirm first</strong>: the app shows what it will change and does nothing without your confirmation. Big changes need you to type the number of files.</li>
      <li><strong>You choose what moves</strong>: after Analyze, every shot (or RAW) has a tick box. Untick anything you want to leave where it is.</li>
      <li><strong>Folder check</strong>: whole drives, system and main user folders, code folders and folders with a Lightroom catalog or Capture One session can't be selected. A folder that doesn't look like one shoot needs an extra "I'm sure" tick.</li>
      <li><strong>Safety locks</strong>: cleanup is blocked when the JPG folder is empty, and nothing happens if the folder changed after the analysis.</li>
      <li><strong>Your photos stay as they are</strong>: the app only reads their capture date. If you use Lightroom or Capture One, rename and split before importing, otherwise the catalog loses track of the files.</li>
      <li><strong>Privacy</strong>: the app runs only on your computer. It doesn't connect to the internet, and has no accounts or telemetry.</li>
      <li><strong>Open source</strong>: the source code is public on GitHub.</li>
    </ul>
    <p>Always keep a backup of your photos before using any program that moves files.</p>

    <h4>Questions</h4>
    <p>Undo, catalogs, crashes, cloud folders, the Windows warning and more: <a href="${FAQ_URL}" target="_blank" rel="noopener">read the FAQ</a>.</p>

    <h4>Updates</h4>
    <p>The app never checks for updates by itself. Your version is shown at the bottom of the window. <a href="${UPDATES_URL}" target="_blank" rel="noopener">See the latest version on Gumroad</a> (opens in your web browser). If it's newer, download it the same way as the first time (you can enter $0) and install it over the old one. Your settings stay. If you downloaded the app from Gumroad, you also get an email when a new version is out.</p>

    <h4>About the author</h4>
    <p>Made by Kacper Rogósz. I built this tool for my own photo sessions. I'm not a professional programmer, and I made it with the help of AI coding assistants. I'm sharing it for free in the hope that it helps other photographers. The software is provided "as is", without warranty of any kind (MIT License). You use it at your own risk.</p>

    <h4>Bugs and ideas</h4>
    <p>Found a bug or have an idea? Report it on GitHub (a free account is needed): <a href="${BUG_REPORT_URL}" target="_blank" rel="noopener">github.com/kacperrogosz/orphan-raw-cleaner/issues</a>. No GitHub account? Email <a href="mailto:${CONTACT_EMAIL}" target="_blank" rel="noopener">${CONTACT_EMAIL}</a></p>
  `;
}

function applyLanguage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  // The language button names the language it switches TO, in that language.
  const langBtn = $('btn-lang-toggle');
  langBtn.textContent = lang === 'pl' ? 'English' : 'Polski';
  langBtn.lang = lang === 'pl' ? 'en' : 'pl';
  langBtn.setAttribute('aria-label', t('aria-lang'));
  langBtn.title = t('aria-lang');
  for (const [id, key] of [['btn-theme-toggle', 'aria-theme'], ['btn-info-toggle', 'aria-about'], ['btn-modal-close', 'aria-close'], ['btn-confirm-close', 'aria-close']]) {
    $(id).setAttribute('aria-label', t(key));
    $(id).title = t(key);
  }
  document.querySelectorAll('[data-i18n]').forEach(node => {
    const key = node.getAttribute('data-i18n');
    if (TRANSLATIONS[lang][key] !== undefined) node.innerHTML = TRANSLATIONS[lang][key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(node => {
    const key = node.getAttribute('data-i18n-placeholder');
    if (TRANSLATIONS[lang][key] !== undefined) node.setAttribute('placeholder', TRANSLATIONS[lang][key]);
  });
  $('modal-body-content').innerHTML = getAboutModalContent(lang);
  syncToggles();
  updateUI();
}

/** Texts of the two fold/unfold buttons follow their state. */
function syncToggles() {
  const renameFolded = $('card-rename').classList.contains('folded');
  $('btn-rename-setup').textContent = t(renameFolded ? 'rename-setup-btn' : 'rename-hide-btn');
  $('btn-rename-setup').setAttribute('aria-expanded', String(!renameFolded));
  const logFolded = document.querySelector('.console-card').classList.contains('folded');
  $('btn-toggle-console').textContent = t(logFolded ? 'console-show-btn' : 'console-hide-btn');
  $('btn-toggle-console').setAttribute('aria-expanded', String(!logFolded));
}

function initLanguage() {
  applyLanguage();
  $('btn-lang-toggle').addEventListener('click', () => {
    if (state.busy) return;
    const next = getLang() === 'pl' ? 'en' : 'pl';
    localStorage.setItem('lang', next);
    // Messages and notices in the steps were written in the old language: clear them (U18).
    // Nothing is lost: the step can simply be analyzed again.
    const hadResults = Object.values(state.plans).some(Boolean) ||
      ['rename-status', 'split-status', 'cleanup-status', 'history-status', 'folder-status'].some(id => $(id).style.display !== 'none');
    resetResults();
    clearStatus('folder-status');
    applyLanguage();
    log(t(next === 'pl' ? 'log-lang-pl' : 'log-lang-en'), 'system');
    if (hadResults) log(t('log-lang-cleared'), 'system');
  });
}

function initTheme() {
  const sun = $('theme-icon-sun');
  const moon = $('theme-icon-moon');
  const apply = light => {
    document.body.classList.toggle('theme-light', light);
    sun.style.display = light ? 'none' : 'inline-block';
    moon.style.display = light ? 'inline-block' : 'none';
  };
  // Until the user picks a theme, follow the Windows light/dark setting.
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = localStorage.getItem('theme');
  apply(saved ? saved === 'light' : !systemDark.matches);
  systemDark.addEventListener('change', e => { if (!localStorage.getItem('theme')) apply(!e.matches); });
  $('btn-theme-toggle').addEventListener('click', () => {
    const light = !document.body.classList.contains('theme-light');
    localStorage.setItem('theme', light ? 'light' : 'dark');
    apply(light);
    log(t(light ? 'log-theme-light' : 'log-theme-dark'), 'system');
  });
}

function initAbout() {
  const modal = $('info-modal');
  let returnFocus = null;
  const open = e => {
    e.preventDefault();
    returnFocus = document.activeElement;
    modal.style.display = 'flex';
    $('btn-modal-close').focus();
  };
  const close = () => {
    if (modal.style.display === 'none') return;
    modal.style.display = 'none';
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
  };
  $('btn-about').addEventListener('click', open);
  $('btn-info-toggle').addEventListener('click', open);
  document.querySelectorAll('.how-link').forEach(a => a.addEventListener('click', open));
  $('btn-modal-close').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  window.addEventListener('keydown', e => {
    if (modal.style.display === 'none') return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') trapFocus(e, modal);
  });
}

function initFolds() {
  $('btn-rename-setup').addEventListener('click', () => {
    $('card-rename').classList.toggle('folded');
    syncToggles();
    markOutputs();
  });
  $('btn-toggle-console').addEventListener('click', () => {
    document.querySelector('.console-card').classList.toggle('folded');
    syncToggles();
  });
}

// -------------------------------------------------------------------------------------
// START
// -------------------------------------------------------------------------------------
async function init() {
  initLanguage();
  initTheme();
  initAbout();
  initFolds();

  if (!window.api) {
    show($('no-api-warning'), true, 'block');
    updateUI();
    return;
  }

  const info = await window.api.appInfo();
  if (info && info.ok) $('app-version').textContent = 'v' + info.version;

  $('btn-select-folder').addEventListener('click', selectFolder);
  $('btn-verify-path').addEventListener('click', verifyFolder);
  $('folder-path').addEventListener('keydown', e => { if (e.key === 'Enter') verifyFolder(); });
  // Typing a different path invalidates the checked folder.
  $('folder-path').addEventListener('input', () => {
    clearStatus('folder-status');
    if (state.folder) {
      state.folder = null;
      resetResults();
      updateUI();
    }
  });

  $('btn-analyze-rename').addEventListener('click', analyzeRename);
  $('btn-execute-rename').addEventListener('click', executeRename);
  $('btn-analyze-split').addEventListener('click', analyzeSplit);
  $('btn-execute-split').addEventListener('click', executeSplit);
  $('btn-analyze-cleanup').addEventListener('click', analyzeCleanup);
  $('btn-execute-cleanup').addEventListener('click', executeCleanup);
  $('btn-undo').addEventListener('click', undoLast);
  $('survey-sure').addEventListener('change', onSureChanged);
  $('btn-open-trash').addEventListener('click', openTrash);
  $('rename-prefix').addEventListener('input', updateUI);
  $('btn-clear-console').addEventListener('click', () => {
    $('console-output').innerHTML = '';
    log(t('log-console-cleared'), 'system');
  });

  updateUI();
  log(t('log-app-loaded'), 'success');
  log(t('log-app-welcome'), 'info');
}

init();
