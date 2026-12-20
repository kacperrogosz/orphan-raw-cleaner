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
// "Check for updates" (L20) opens a small window with the version; its button only opens this page in the
// web browser. The app itself never goes online. The website's download box shows the latest version
// (easier for photographers than GitHub). Keep in sync with the button in index.html (#updates-website).
const UPDATES_URL = 'https://kacperrogosz.github.io/orphan-raw-cleaner/#download';
// "Donate" only opens the author's Ko-fi page in the web browser. Never a pop-up or reminder.
// Always "donate/donation", never "tip": the money supports the maintenance. Keep in sync with the footer link in index.html.
const DONATE_URL = 'https://ko-fi.com/kacperrogosz';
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
    'rename-hide-btn': "Hide",
    'rename-show-btn': "Show",
    'fold-hide': "Hide results",
    'fold-show': "Show results",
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
    'status-cleanup-next': 'Check them in the trash folder first. When you\'re sure the result is right, you can delete the "{trash}" folder yourself to free up disk space. This deletes the moved RAWs and the history of all changes in this folder, so nothing can be undone in the app after that. Until you do, Undo can put everything back.',
    'status-failures': "{n} files could not be moved and stayed where they were. The reason for each is in History.",

    'console-title': "History",
    'history-hint': 'Every change the app made in this folder, newest first. The record is kept in the _OrphanRawCleaner_Trash folder.',
    'history-empty': 'No changes in this folder yet.',
    'history-files': '{count} files',
    'history-state-done': 'Done',
    'history-state-undone': 'Undone',
    'history-state-undo-partial': 'Partly undone',
    'history-state-interrupted': 'Interrupted',
    'history-problems': '{n} files need attention',
    'history-show-files': 'Show files',
    'history-hide-files': 'Hide files',
    'history-col-before': 'Before',
    'history-col-after': 'After',
    'history-col-note': 'Note',
    'history-more': 'The first {shown} of {total} files are shown here.',
    'history-open-csv': 'Open the full list (Excel)',
    'history-see-details': 'See the details in History',
    'entry-missing': 'not found',
    'entry-moved-elsewhere': 'now at {where}',
    'entry-undo-skipped': 'not put back',
    'entry-undo-failed': 'not put back',
    'entry-failed': 'not moved',
    'err-HISTORY_NOT_FOUND': 'The history file of this step is gone: its folder in _OrphanRawCleaner_Trash, or the history.json in it, was deleted or renamed.',
    'err-LIST_NOT_OPENED': 'Windows couldn\'t open the list (history.csv): maybe no program is set to open .csv files, or the file was deleted. It is in this step\'s folder inside _OrphanRawCleaner_Trash.',
    'err-HISTORY_GONE': 'Nothing was undone. The history file of that step (history.json in its folder inside _OrphanRawCleaner_Trash) is gone, so the app no longer knows which files to put back. Was the trash folder, or a file in it, deleted?',
    'err-HISTORY_CHANGED': 'Nothing was undone. The history of this folder changed after the window last read it.',
    'undo-next-shown': 'The history was read again: the bar above now shows the step Undo would reverse next.',
    'undo-nothing-left': 'The history was read again: there is no other step to undo in this folder.',
    'lost-records': '⚠️ The history files of {n} steps are missing ({folders}, in the _OrphanRawCleaner_Trash folder). Undo can\'t reverse those steps.',
    'lost-records-files': 'Files still in there: {n} (after Clean up: the RAWs it set aside). They are safe there, but the app can\'t put them back: move them back by hand if you need them.',
    'confirm-undo-lost': 'Note: the history files of {n} steps in this folder are missing. If one of them moved files of this step, Undo leaves those files where they are now and tells you where.',
    'footer-credit': 'Free, open source (MIT)',
    'footer-about': 'About',
    'footer-updates': 'Check for updates',
    'footer-bug': 'Report a bug',
    'footer-donate': 'Donate',
    'report-title': 'Report a bug or share an idea',
    'report-text': 'Tell me what happened, or what you would like the app to do. Please include your app version (below). Never send your photos.',
    'report-email-label': 'Email',
    'report-version-label': 'App version',
    'report-copy': 'Copy',
    'report-copied': 'Copied',
    'report-email': 'Open email program',
    'report-github': 'Report on GitHub',
    'report-hint': 'If your email program doesn\'t open (for example when you use Gmail in a browser), copy the address and write from your usual email. GitHub needs a free account.',
    'updates-title': 'Check for updates',
    'updates-current': 'Your version',
    'updates-text': 'The app doesn\'t update itself: it never connects to the internet (a privacy promise). Open the website and compare the latest version shown there with yours.',
    'updates-open': 'Open website',
    'updates-hint': 'The website opens in your web browser. If a newer version is there, download it and install it over this one. Your settings and your history of changes stay.',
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
    'confirm-cleanup-text-some': "{count} of the {total} RAW files without a JPG/HEIF will be moved to \"{trash}\" inside this folder. Nothing is deleted. You can undo this.",
    'confirm-cleanup-sidecars': '{n} .xmp sidecar files will be moved with their RAWs.',
    'confirm-cleanup-ok': 'Move {count} files',
    'confirm-split-title': 'Move files into subfolders?',
    'confirm-split-text': "{count} files lying directly in this folder will be moved into the JPG, HEIF and RAW subfolders. You can undo this.",
    'confirm-split-ok': 'Move {count} files',
    'confirm-rename-title': 'Rename files?',
    'confirm-rename-text': '{count} files will get new names. Examples:',
    'confirm-rename-merge': "All photos will be moved directly into \"{folder}\" (the folder you chose). Folders left empty will be moved to the trash folder.",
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
    'notice-rename-outside': 'ℹ️ {n} photos in subfolders ({folders}) are left as they are. To rename them too, tick "Gather photos from subfolders into this folder" and click Analyze again.',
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
    'err-FOLDER_NOT_FOUND': 'This folder does not exist (or its drive is not connected). Choose the folder of one photo session.',
    'err-FOLDER_NOT_DIR': 'This path points to a file, not a folder.',
    'err-FOLDER_DRIVE_ROOT': 'A whole drive cannot be used. Choose the folder of one photo session.',
    'err-FOLDER_SYSTEM_FOLDER': 'This is a system or program folder and cannot be used. Choose the folder of one photo session.',
    'err-FOLDER_PROFILE_FOLDER': 'This is a main user folder (like Pictures or Desktop). Choose the folder of one photo session inside it.',
    'err-FOLDER_INSIDE_TRASH': 'This folder is inside a trash folder and cannot be used. Choose the folder of one photo session.',
    'err-FOLDER_CODE_FOLDER': 'This folder contains program code or a software project ("{marker}"), not a photo shoot. Choose the folder of one shoot.',
    'err-FOLDER_PHOTO_CATALOG': 'This folder contains a photo catalog or library ("{marker}"). Renaming or moving files here would break the catalog\'s links to them. Choose a folder of photos without a catalog.',
    'err-FOLDER_NOT_CONFIRMED': "This folder doesn't look like one photo shoot. Tick \"I'm sure\" under the folder box first.",
    'survey-title': "⚠️ This doesn't look like one photo shoot",
    'survey-explain': 'Renaming or moving files here could mix up photos from many places. Choose the folder of one shoot instead. Continue only if you are sure.',
    'survey-sure': "I'm sure this folder is one photo shoot",
    'nest-title': '⚠️ Another history of changes overlaps this folder',
    'nest-INSIDE_SESSION': 'The folder above, "{folder}", already has its own history of changes. One shoot can have only one history, or Undo could get mixed up. So Rename, Split and Clean up are locked here. Open "{folder}" instead. The history is kept in its _OrphanRawCleaner_Trash folder: if you have finished with "{folder}", you can delete that folder to end its history. That also deletes the RAWs set aside in it, and Undo is no longer possible there.',
    'nest-CONTAINS_SESSION': 'These subfolders already have their own history of changes: {folders}. One shoot can have only one history, or Undo could get mixed up. So Rename, Split and Clean up are locked here. Open each of those folders on its own. Each history is kept in that subfolder\'s _OrphanRawCleaner_Trash folder: if you have finished with them, you can delete those folders to end their history. That also deletes the RAWs set aside in them, and Undo is no longer possible there.',
    'nest-undo': 'Undo still works here, so you can always put files back.',
    'nest-open': 'Open "{folder}"',
    'err-FOLDER_INSIDE_SESSION': 'A folder above this one already has its own history of changes. Open that folder instead.',
    'err-FOLDER_CONTAINS_SESSION': 'A subfolder already has its own history of changes. Open that subfolder on its own.',
    'survey-MANY_SUBFOLDERS': '{n} subfolders',
    'survey-MANY_OTHER_FILES': '{n} files that are not photos or videos ({percent}% of all files)',
    'survey-LONG_DATE_RANGE': 'Photos taken over {days} days ({from} – {to})',
    'survey-MANY_SHOTS': '{n} shots',
    'survey-TOO_MANY_FILES': 'More than {n} files and folders (the check stopped there)',
    'err-BUSY': 'Nothing was started: another operation is still running. Wait until it finishes, then try again.',
    'err-PLAN_EXPIRED': 'Nothing was changed: this analysis no longer applies, because something else happened in the app after it (another step, Undo, or the folder was checked again). Run the step again with its button above to see the folder as it is now.',
    'err-PLAN_INVALID': 'Nothing was changed: this step can\'t run with the last analysis (it found a problem, or a setting was changed after it). Run the analysis again.',
    'err-CONFIRMATION_MISMATCH': 'Nothing was changed: the number you typed didn\'t match the number of files.',
    'err-CHANGED_SINCE_ANALYSIS': 'Nothing was changed: files in the folder were added, removed or renamed after the analysis. Analyze again to see the folder as it is now.',
    'err-NOTHING_TO_DO': 'Nothing was changed: no file was left to move or rename.',
    'rename-nothing': 'Nothing to rename: every ticked shot already has the name it would get.',
    'split-nothing': 'Nothing to move: no JPG, HEIF or RAW file lies directly in this folder. Split only moves files from the folder itself, not from its subfolders.',
    'err-FOLDER_CHOICE_INVALID': "Those folders can't be used. Pick two different folders inside the session folder, then try again.",
    'err-SELECTION_INVALID': 'The list of unticked files did not match the analysis. Nothing was changed. Please analyze again.',
    'err-INVALID_PREFIX': 'The prefix may only contain letters, digits, spaces, "-", "_" and ".", and must start with a letter or digit.',
    'err-INVALID_START_NUMBER': 'The first number must be a whole number between 0 and 9999999.',
    'err-FAILED_AND_REVERTED': 'Renaming failed ({error}). All changes were reverted; your files have their original names.',
    'err-FAILED_REVERT_INCOMPLETE': 'Renaming failed ({error}) and some files could not be reverted automatically. Click Undo, and check the history.csv file in the trash folder.',
    'err-TRASH_NOT_FOUND': "There is no _OrphanRawCleaner_Trash folder here yet: the app creates it with the first step that changes files.",
    'err-NOTHING_TO_UNDO': 'There is nothing to undo.',
    'err-UNEXPECTED': 'Unexpected error ({message}). Check History to see whether any file was moved, and please report it with "Report a bug" at the bottom of the window.',
    'err-generic': 'Error ({code}). Check History to see whether any file was moved, and please report it with "Report a bug" at the bottom of the window.',

    // log
    'log-theme-dark': 'Switched to dark theme.',
    'log-theme-light': 'Switched to light theme.',
    'log-lang-pl': 'Przełączono język na polski.',
    'log-lang-en': 'Language switched to English.',
    'log-lang-cleared': "Step results were cleared after the language change. Run a step again to see them.",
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
    'log-failures': '{n} files could not be moved (details in history.csv in the trash folder):',
    'log-undo-success': 'Undo complete: {count} files are back in their original places.',
    'log-undo-nothing-moved': 'Undo complete: all {n} files were already in their original places, so nothing had to be moved.',
    'status-undo-already': '{n} files were already in their original places.',
    'status-undo-incomplete': 'Undo incomplete: {count} restored, {n} not found.',
    'status-undo-closed': 'Nothing more can be restored for this step, so it now counts as undone. The next Undo goes to the step before.',
    'log-undo-partial': 'Undo incomplete: {count} files restored, {n} problems:',
    'status-undo-missing': "{n} files were neither where this step left them nor anywhere else in this folder, so they can't be put back (for example JPGs deleted while culling, or files deleted from the trash folder). Their names are in History.",
    'status-undo-moved': "{n} files were moved somewhere else after this step, so they were left where they are now. Nothing was lost. Move them back by hand, then click Undo again.",
    'status-undo-partial': 'Undo incomplete: {count} restored, {n} not put back.',
    'status-undo-occupied': "{n} files were not put back because another file with the same name is now in their original place. That file was not overwritten. Move or rename it, then click Undo again.",
    'status-undo-locked': '{n} files could not be moved, probably because another program is using them. Close that program, then click Undo again.',
    'status-undo-other': '{n} files could not be put back. The details are in History.',
    'reason-OCCUPIED': 'the original place is taken by another file',
    'reason-LOCKED': 'the file is in use by another program',
    'reason-OTHER': 'the file could not be moved',
    'log-undo-missing': '{n} files were not found, so they could not be restored:',
    'problem-FILE_MISSING': 'missing: {file}',
    'problem-ORIGINAL_OCCUPIED': 'original place already taken: {file}',
    'problem-FILE_MOVED_ELSEWHERE': 'moved after this step, now at {where}: {file}',
    'problem-other': '{code}: {file}',

    // summary total once something is unticked (U21)
    'stat-of': '{n} of {total}',

    // singular forms, used by t() when the number is 1 (U22)
    'history-last#one': 'Last operation: <strong>{op}</strong> · 1 file · {date}',
    'history-last-partial#one': 'Last operation: <strong>{op}</strong> · 1 file · {date} · <em>undo was incomplete; you can try again</em>',
    'status-cleanup-done#one': 'Done. Moved 1 RAW file to the trash folder.',
    'status-failures#one': "1 file could not be moved and stayed where it was. The reason is in History.",
    'history-files#one': '1 file',
    'history-problems#one': '1 file needs attention',
    'more-files#one': '…and 1 more',
    'confirm-left-out-cleanup#one': '1 unticked RAW file stays where it is.',
    'confirm-left-out-shots#one': '1 unticked shot stays as it is.',
    'log-left-out#one': '1 unticked item was left as it is.',
    'confirm-cleanup-text#one': "1 RAW file has no JPG/HEIF with the same name and will be moved to \"{trash}\" inside this folder. Nothing is deleted. You can undo this.",
    'confirm-cleanup-sidecars#one': '1 .xmp sidecar file will be moved with its RAW.',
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
    'notice-rename-outside#one': 'ℹ️ 1 photo in a subfolder ({folders}) is left as it is. To rename it too, tick "Gather photos from subfolders into this folder" and click Analyze again.',
    'notice-leftover-temps#one': '⚠️ 1 file with a temporary name ({suffix}) was found. Use Undo first, if a previous rename was interrupted.',
    'notice-unchanged#one': 'ℹ️ 1 file already has the right name and stays as it is.',
    'log-cleanup-success#one': 'Moved 1 RAW file to the trash folder: {path}',
    'log-rename-success#one': 'Done. Renamed 1 file.',
    'log-rename-dirs#one': 'Moved 1 empty folder to the trash folder.',
    'log-failures#one': '1 file could not be moved (details in history.csv in the trash folder):',
    'log-undo-success#one': 'Undo complete: 1 file is back in its original place.',
    'log-undo-nothing-moved#one': 'Undo complete: the file was already in its original place, so nothing had to be moved.',
    'status-undo-already#one': '1 file was already in its original place.',
    'lost-records#one': '⚠️ The history file of 1 step is missing ({folders}, in the _OrphanRawCleaner_Trash folder). Undo can\'t reverse that step.',
    'lost-records-files#one': 'Files still in there: 1 (after Clean up: the RAW it set aside). It is safe there, but the app can\'t put it back: move it back by hand if you need it.',
    'confirm-undo-lost#one': 'Note: the history file of 1 step in this folder is missing. If it moved files of this step, Undo leaves those files where they are now and tells you where.',
    'status-undo-missing#one': "1 file was neither where this step left it nor anywhere else in this folder, so it can't be put back (for example a JPG deleted while culling, or a file deleted from the trash folder). Its name is in History.",
    'status-undo-moved#one': "1 file was moved somewhere else after this step, so it was left where it is now. Nothing was lost. Move it back by hand, then click Undo again.",
    'status-undo-occupied#one': "1 file was not put back because another file with the same name is now in its original place. That file was not overwritten. Move or rename it, then click Undo again.",
    'status-undo-locked#one': '1 file could not be moved, probably because another program is using it. Close that program, then click Undo again.',
    'status-undo-other#one': '1 file could not be put back. The details are in History.',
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
    'rename-hide-btn': "Ukryj",
    'rename-show-btn': "Pokaż",
    'fold-hide': "Ukryj wyniki",
    'fold-show': "Pokaż wyniki",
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
    'status-cleanup-next': 'Najpierw sprawdź je w folderze kosza. Gdy masz pewność, że wynik jest dobry, możesz sam usunąć folder „{trash}”, aby zwolnić miejsce na dysku. To usuwa przeniesione pliki RAW i historię wszystkich zmian w tym folderze, więc potem nie da się już niczego cofnąć w programie. Dopóki tego nie zrobisz, Cofnij może przywrócić wszystko.',
    'status-failures': "Nie udało się przenieść plików: {n}. Zostały tam, gdzie były. Powód dla każdego z nich jest w Historii.",

    'console-title': "Historia",
    'history-hint': 'Każda zmiana wprowadzona przez program w tym folderze, od najnowszej. Zapis jest w folderze _OrphanRawCleaner_Trash.',
    'history-empty': 'W tym folderze nie ma jeszcze zmian.',
    'history-files': 'plików: {count}',
    'history-state-done': 'Wykonano',
    'history-state-undone': 'Cofnięto',
    'history-state-undo-partial': 'Cofnięto częściowo',
    'history-state-interrupted': 'Przerwano',
    'history-problems': 'pliki do sprawdzenia: {n}',
    'history-show-files': 'Pokaż pliki',
    'history-hide-files': 'Ukryj pliki',
    'history-col-before': 'Przed',
    'history-col-after': 'Po',
    'history-col-note': 'Uwagi',
    'history-more': 'Pokazano pierwsze {shown} z {total} plików.',
    'history-open-csv': 'Otwórz pełną listę (Excel)',
    'history-see-details': 'Zobacz szczegóły w Historii',
    'entry-missing': 'nie znaleziono',
    'entry-moved-elsewhere': 'teraz w {where}',
    'entry-undo-skipped': 'nie przywrócono',
    'entry-undo-failed': 'nie przywrócono',
    'entry-failed': 'nie przeniesiono',
    'err-HISTORY_NOT_FOUND': 'Nie ma pliku historii tego kroku: jego folder w _OrphanRawCleaner_Trash albo plik history.json w nim został usunięty lub przemianowany.',
    'err-LIST_NOT_OPENED': 'Windows nie otworzył listy (history.csv): może żaden program nie jest ustawiony do otwierania plików .csv albo plik został usunięty. Leży w folderze tego kroku w _OrphanRawCleaner_Trash.',
    'err-HISTORY_GONE': 'Nic nie zostało cofnięte. Nie ma pliku historii tego kroku (history.json w jego folderze w _OrphanRawCleaner_Trash), więc program nie wie już, które pliki przywrócić. Czy folder kosza albo plik w nim został usunięty?',
    'err-HISTORY_CHANGED': 'Nic nie zostało cofnięte. Historia tego folderu zmieniła się, odkąd okno ostatnio ją odczytało.',
    'undo-next-shown': 'Historia została odczytana ponownie: pasek powyżej pokazuje teraz krok, który Cofnij odwróci jako następny.',
    'undo-nothing-left': 'Historia została odczytana ponownie: w tym folderze nie ma innego kroku do cofnięcia.',
    'lost-records': '⚠️ Brakuje pliku historii kroków: {n} ({folders}, w folderze _OrphanRawCleaner_Trash). Cofnij nie może ich odwrócić.',
    'lost-records-files': 'Pliki, które nadal tam są: {n} (po Sprzątaniu: odłożone pliki RAW). Są tam bezpieczne, ale program nie przywróci ich sam: jeśli ich potrzebujesz, przenieś je z powrotem ręcznie.',
    'confirm-undo-lost': 'Uwaga: brakuje pliku historii kroków w tym folderze: {n}. Jeśli któryś z nich przeniósł pliki tego kroku, Cofnij zostawi je tam, gdzie są teraz, i poda, gdzie leżą.',
    'footer-credit': 'Darmowy, open source (MIT)',
    'footer-about': 'O programie',
    'footer-updates': 'Sprawdź aktualizacje',
    'footer-bug': 'Zgłoś błąd',
    'footer-donate': 'Wesprzyj',
    'report-title': 'Zgłoś błąd lub podziel się pomysłem',
    'report-text': 'Napisz, co się stało albo co program mógłby robić. Podaj wersję programu (poniżej). Nigdy nie wysyłaj swoich zdjęć.',
    'report-email-label': 'E-mail',
    'report-version-label': 'Wersja programu',
    'report-copy': 'Kopiuj',
    'report-copied': 'Skopiowano',
    'report-email': 'Otwórz program pocztowy',
    'report-github': 'Zgłoś na GitHubie',
    'report-hint': 'Jeśli program pocztowy się nie otworzy (np. gdy używasz Gmaila w przeglądarce), skopiuj adres i napisz ze swojej zwykłej poczty. GitHub wymaga darmowego konta.',
    'updates-title': 'Sprawdź aktualizacje',
    'updates-current': 'Twoja wersja',
    'updates-text': 'Program sam się nie aktualizuje: nigdy nie łączy się z internetem (to obietnica prywatności). Otwórz stronę programu i porównaj podaną tam najnowszą wersję ze swoją.',
    'updates-open': 'Otwórz stronę',
    'updates-hint': 'Strona otworzy się w przeglądarce. Jeśli jest tam nowsza wersja, pobierz ją i zainstaluj na tę. Twoje ustawienia i historia zmian zostaną.',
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
    'confirm-cleanup-text-some': "Z {total} plików RAW bez JPG/HEIF zostanie przeniesionych {count} do folderu „{trash}” wewnątrz tego folderu. Nic nie zostanie skasowane. Tę operację można cofnąć.",
    'confirm-cleanup-sidecars': 'Pliki .xmp, które zostaną przeniesione razem ze swoimi plikami RAW: {n}.',
    'confirm-cleanup-ok': 'Przenieś pliki ({count})',
    'confirm-split-title': 'Przenieść pliki do podfolderów?',
    'confirm-split-text': "Plików leżących bezpośrednio w tym folderze: {count}. Zostaną przeniesione do podfolderów JPG, HEIF i RAW. Tę operację można cofnąć.",
    'confirm-split-ok': 'Przenieś pliki ({count})',
    'confirm-rename-title': 'Zmienić nazwy plików?',
    'confirm-rename-text': 'Plików, które dostaną nowe nazwy: {count}. Przykłady:',
    'confirm-rename-merge': "Wszystkie zdjęcia zostaną przeniesione bezpośrednio do folderu „{folder}” (tego, który wybrano). Puste foldery trafią do folderu kosza.",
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
    'notice-rename-outside': 'ℹ️ Zdjęcia w podfolderach ({folders}) zostają bez zmian: {n}. Aby zmienić też ich nazwy, zaznacz „Zbierz zdjęcia z podfolderów do tego folderu” i kliknij ponownie Analizuj.',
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
    'block-NO_KEEPERS': '⛔ Folder JPG/HEIF jest pusty. Każdy RAW wyglądałby na osierocony, więc Sprzątanie jest zablokowane. Upewnij się, że pliki JPG są na miejscu (i w pełni zsynchronizowane).',
    'block-NAME_CONFLICTS': '⛔ Niektóre pliki już istnieją w folderach docelowych, więc nic nie zostanie przeniesione:',

    'err-FOLDER_EMPTY_PATH': "Wpisz ścieżkę folderu lub kliknij „Wybierz folder…”.",
    'err-FOLDER_NOT_ABSOLUTE': 'Wpisz pełną ścieżkę zaczynającą się od litery dysku (np. D:\\Zdjęcia\\Sesja).',
    'err-FOLDER_NOT_FOUND': 'Ten folder nie istnieje (albo jego dysk nie jest podłączony). Wybierz folder jednej sesji zdjęciowej.',
    'err-FOLDER_NOT_DIR': 'Ta ścieżka prowadzi do pliku, a nie do folderu.',
    'err-FOLDER_DRIVE_ROOT': 'Nie można użyć całego dysku. Wybierz folder jednej sesji zdjęciowej.',
    'err-FOLDER_SYSTEM_FOLDER': 'To folder systemowy lub folder programu i nie można go użyć. Wybierz folder jednej sesji zdjęciowej.',
    'err-FOLDER_PROFILE_FOLDER': 'To główny folder użytkownika (np. Obrazy lub Pulpit). Wybierz znajdujący się w nim folder jednej sesji.',
    'err-FOLDER_INSIDE_TRASH': 'Ten folder znajduje się w folderze kosza i nie można go użyć. Wybierz folder jednej sesji zdjęciowej.',
    'err-FOLDER_CODE_FOLDER': 'Ten folder zawiera kod programu lub projekt („{marker}”), a nie sesję zdjęciową. Wybierz folder jednej sesji.',
    'err-FOLDER_PHOTO_CATALOG': 'Ten folder zawiera katalog lub bibliotekę zdjęć („{marker}”). Zmiana nazw lub przenoszenie plików zerwałoby ich powiązania w katalogu. Wybierz folder ze zdjęciami bez katalogu.',
    'err-FOLDER_NOT_CONFIRMED': 'Ten folder nie wygląda na jedną sesję. Najpierw zaznacz „Mam pewność” pod polem folderu.',
    'survey-title': '⚠️ To nie wygląda na jedną sesję zdjęciową',
    'survey-explain': 'Zmiana nazw lub przenoszenie plików w tym miejscu może pomieszać zdjęcia z wielu miejsc. Lepiej wybierz folder jednej sesji. Kontynuuj tylko, jeśli masz pewność.',
    'survey-sure': 'Mam pewność, że to folder jednej sesji zdjęciowej',
    'nest-title': '⚠️ Ten folder pokrywa się z inną historią zmian',
    'nest-INSIDE_SESSION': 'Folder wyżej, „{folder}”, ma już własną historię zmian. Jedna sesja może mieć tylko jedną historię, inaczej Cofnij mogłoby się pomylić. Dlatego Zmiana nazw, Rozdzielanie i Sprzątanie są tu zablokowane. Otwórz zamiast tego „{folder}”. Historia jest zapisana w jego folderze _OrphanRawCleaner_Trash: jeśli praca w „{folder}” jest skończona, możesz usunąć ten folder, aby zakończyć jego historię. Usuniesz wtedy też odłożone w nim pliki RAW i nie będzie już można tam nic cofnąć.',
    'nest-CONTAINS_SESSION': 'Te podfoldery mają już własną historię zmian: {folders}. Jedna sesja może mieć tylko jedną historię, inaczej Cofnij mogłoby się pomylić. Dlatego Zmiana nazw, Rozdzielanie i Sprzątanie są tu zablokowane. Otwórz każdy z tych folderów osobno. Każda historia jest zapisana w folderze _OrphanRawCleaner_Trash danego podfolderu: jeśli praca w nich jest skończona, możesz usunąć te foldery, aby zakończyć ich historię. Usuniesz wtedy też odłożone w nich pliki RAW i nie będzie już można tam nic cofnąć.',
    'nest-undo': 'Cofnij nadal tu działa, więc zawsze możesz przywrócić pliki.',
    'nest-open': 'Otwórz „{folder}”',
    'err-FOLDER_INSIDE_SESSION': 'Folder wyżej ma już własną historię zmian. Otwórz zamiast tego tamten folder.',
    'err-FOLDER_CONTAINS_SESSION': 'Podfolder ma już własną historię zmian. Otwórz ten podfolder osobno.',
    'survey-MANY_SUBFOLDERS': 'Podfoldery: {n}',
    'survey-MANY_OTHER_FILES': 'Pliki, które nie są zdjęciami ani filmami: {n} ({percent}% wszystkich plików)',
    'survey-LONG_DATE_RANGE': 'Zdjęcia z {days} dni ({from} – {to})',
    'survey-MANY_SHOTS': 'Zdjęcia: {n}',
    'survey-TOO_MANY_FILES': 'Ponad {n} plików i folderów (sprawdzanie zatrzymało się na tej liczbie)',
    'err-BUSY': 'Nic nie zostało uruchomione: inna operacja wciąż trwa. Poczekaj, aż się skończy, i spróbuj ponownie.',
    'err-PLAN_EXPIRED': 'Nic nie zostało zmienione: ta analiza już nie obowiązuje, bo po niej w programie stało się coś innego (inny krok, Cofnij albo ponowne sprawdzenie folderu). Uruchom krok ponownie przyciskiem powyżej, aby zobaczyć folder w obecnym stanie.',
    'err-PLAN_INVALID': 'Nic nie zostało zmienione: tego kroku nie da się wykonać na podstawie ostatniej analizy (wykryła problem albo po niej zmieniono ustawienie). Wykonaj analizę ponownie.',
    'err-CONFIRMATION_MISMATCH': 'Nic nie zostało zmienione: wpisana liczba nie zgadza się z liczbą plików.',
    'err-CHANGED_SINCE_ANALYSIS': 'Nic nie zostało zmienione: po analizie w folderze dodano, usunięto lub przemianowano pliki. Wykonaj analizę ponownie, aby zobaczyć folder w obecnym stanie.',
    'err-NOTHING_TO_DO': 'Nic nie zostało zmienione: nie został żaden plik do przeniesienia ani zmiany nazwy.',
    'rename-nothing': 'Nie ma czego zmieniać: każde zaznaczone zdjęcie ma już nazwę, którą by dostało.',
    'split-nothing': 'Nie ma czego przenosić: żaden plik JPG, HEIF ani RAW nie leży bezpośrednio w tym folderze. Rozdzielanie przenosi tylko pliki z samego folderu, nie z jego podfolderów.',
    'err-FOLDER_CHOICE_INVALID': 'Tych folderów nie można użyć. Wybierz dwa różne foldery wewnątrz folderu sesji i spróbuj ponownie.',
    'err-SELECTION_INVALID': 'Lista odznaczonych plików nie zgadza się z analizą. Nic nie zostało zmienione. Wykonaj analizę ponownie.',
    'err-INVALID_PREFIX': 'Prefiks może zawierać tylko litery, cyfry, spacje oraz „-”, „_” i „.” i musi zaczynać się od litery lub cyfry.',
    'err-INVALID_START_NUMBER': 'Pierwszy numer musi być liczbą całkowitą od 0 do 9999999.',
    'err-FAILED_AND_REVERTED': 'Zmiana nazw nie powiodła się ({error}). Wszystkie zmiany zostały cofnięte, pliki mają swoje pierwotne nazwy.',
    'err-FAILED_REVERT_INCOMPLETE': 'Zmiana nazw nie powiodła się ({error}) i części plików nie udało się automatycznie przywrócić. Kliknij Cofnij i sprawdź plik history.csv w folderze kosza.',
    'err-TRASH_NOT_FOUND': "Nie ma tu jeszcze folderu _OrphanRawCleaner_Trash: program tworzy go przy pierwszym kroku, który zmienia pliki.",
    'err-NOTHING_TO_UNDO': 'Nie ma nic do cofnięcia.',
    'err-UNEXPECTED': 'Nieoczekiwany błąd ({message}). Sprawdź w Historii, czy jakiś plik został przeniesiony, i zgłoś błąd przez „Zgłoś błąd” na dole okna.',
    'err-generic': 'Błąd ({code}). Sprawdź w Historii, czy jakiś plik został przeniesiony, i zgłoś błąd przez „Zgłoś błąd” na dole okna.',

    'log-theme-dark': 'Przełączono na motyw ciemny.',
    'log-theme-light': 'Przełączono na motyw jasny.',
    'log-lang-pl': 'Przełączono język na polski.',
    'log-lang-en': 'Language switched to English.',
    'log-lang-cleared': "Po zmianie języka wyniki kroków zostały wyczyszczone. Wykonaj krok ponownie, aby je zobaczyć.",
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
    'log-failures': 'Nie udało się przenieść plików: {n} (szczegóły w history.csv w folderze kosza):',
    'log-undo-success': 'Cofnięto: pliki wróciły na swoje miejsca ({count}).',
    'log-undo-nothing-moved': 'Cofnięto: wszystkie pliki ({n}) były już na swoich miejscach, więc nic nie trzeba było przenosić.',
    'status-undo-already': 'Pliki, które były już na swoich miejscach: {n}.',
    'status-undo-incomplete': 'Cofnięcie niepełne: przywrócono {count}, nie znaleziono {n}.',
    'status-undo-closed': 'Dla tego kroku nie da się przywrócić nic więcej, więc liczy się jako cofnięty. Następne Cofnij dotyczy kroku wcześniejszego.',
    'log-undo-partial': 'Cofnięcie niepełne: przywrócono pliki ({count}), problemy ({n}):',
    'status-undo-moved': 'Pliki przeniesione gdzie indziej po tym kroku: {n}. Zostały tam, gdzie są teraz. Nic nie zginęło. Przenieś je z powrotem ręcznie, a potem kliknij ponownie Cofnij.',
    'status-undo-partial': 'Cofnięcie niepełne: przywrócono {count}, nie przywrócono {n}.',
    'status-undo-occupied': 'Nie przywrócono plików: {n}, bo w ich pierwotnym miejscu jest teraz inny plik o tej samej nazwie. Ten plik nie został nadpisany. Przenieś go lub zmień jego nazwę, a potem kliknij ponownie Cofnij.',
    'status-undo-locked': 'Nie udało się przenieść plików: {n}, prawdopodobnie używa ich inny program. Zamknij go, a potem kliknij ponownie Cofnij.',
    'status-undo-other': 'Nie udało się przywrócić plików: {n}. Szczegóły są w Historii.',
    'reason-OCCUPIED': 'pierwotne miejsce zajmuje inny plik',
    'reason-LOCKED': 'plik jest używany przez inny program',
    'reason-OTHER': 'nie udało się przenieść pliku',
    'status-undo-missing': 'Plików nie ma ani tam, gdzie zostawił je ten krok, ani nigdzie indziej w tym folderze: {n}. Nie da się ich przywrócić (np. JPG usunięte podczas selekcji albo pliki usunięte z folderu kosza). Ich nazwy są w Historii.',
    'log-undo-missing': 'Nie znaleziono plików ({n}), więc nie zostały przywrócone:',
    'problem-FILE_MISSING': 'brak pliku: {file}',
    'problem-ORIGINAL_OCCUPIED': 'pierwotne miejsce jest zajęte: {file}',
    'problem-FILE_MOVED_ELSEWHERE': 'przeniesiony po tym kroku, teraz w {where}: {file}',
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

// The old on-screen activity log was replaced by the real History (2026-12-19): results are shown in
// the cards, and History lists what was saved in this folder. log() only writes to the developer console.
function log(message, type = 'info') {
  if (type === 'error') console.warn(message); else console.info(message);
}

// -------------------------------------------------------------------------------------
// FEEDBACK INSIDE THE CARDS
// History is below the steps, so every result and error is also
// shown right where the user clicked. Text is always inserted as text, never as HTML.
// -------------------------------------------------------------------------------------

/** kind: success | error | warning | info | working. The first line is shown in bold. */
function setStatus(id, kind, lines, extraNodes = []) {
  const box = $(id);
  unfold(box);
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

/** Results, notices, a message or a button in a step's body (Rename's own options don't count). */
function hasResults(card) {
  return [...card.querySelector('.op-body').children].some(c =>
    !c.classList.contains('rename-options') && c.style.display !== 'none' && (c.childElementCount > 0 || c.textContent.trim() !== ''));
}

/**
 * A step card gets a divider above its results only when something is shown there. L21: every step can
 * be folded to its header; the fold button says what it will do, and appears only when there is
 * something to fold (Rename's "Set up…" / "Hide" button always folds the whole step).
 */
function markOutputs() {
  document.querySelectorAll('.op-card').forEach(card => {
    const body = card.querySelector('.op-body');
    const folded = card.classList.contains('folded');
    card.classList.toggle('has-output', [...body.children].some(c => c.offsetParent !== null));
    const results = hasResults(card);
    const fold = card.querySelector('.fold-btn');
    if (fold) {
      show(fold, results, 'inline-block');
      fold.textContent = t(folded ? 'fold-show' : 'fold-hide');
      fold.setAttribute('aria-expanded', String(!folded));
    }
    if (card.id === 'card-rename') {
      $('btn-rename-setup').textContent = t(!folded ? 'rename-hide-btn' : results ? 'rename-show-btn' : 'rename-setup-btn');
      $('btn-rename-setup').setAttribute('aria-expanded', String(!folded));
    }
  });
}

/** L21: new results or a message always show, even if the user folded the step earlier. */
function unfold(node) {
  const card = node && node.closest('.op-card');
  if (card) card.classList.remove('folded');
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
  nesting: null,      // A19: { outer } or { inner: [...] } when another history overlaps this folder
  lostRecords: [],    // L24: step folders in the trash whose history file is gone [{ name, operation, files }]
  history: [],        // operations saved in this folder, newest first (from the main process)
  historyOpen: null,  // batch name of the History item whose files are shown
  historyDetails: {}, // batch name -> { total, entries }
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

/** A19: the red box when another history overlaps this folder. The steps stay locked; Undo works. */
function renderNesting() {
  const n = state.folder ? state.nesting : null;
  show($('folder-nesting'), !!n, 'block');
  if (!n) return;
  const names = n.inner || [];
  const folders = names.length > 5 ? names.slice(0, 5).join(', ') + ', …' : names.join(', ');
  $('nesting-text').textContent = n.outer
    ? tText('nest-INSIDE_SESSION', { folder: n.outer })
    : tText('nest-CONTAINS_SESSION', { folders });
  show($('nesting-undo'), !!state.undoable, 'block');
  const btn = $('btn-open-outer');
  show(btn, !!n.outer, 'inline-block');
  btn.textContent = n.outer ? tText('nest-open', { folder: n.outer }) : '';
  btn.disabled = state.busy;
}

async function openOuterFolder() {
  if (!state.nesting || !state.nesting.outer) return;
  $('folder-path').value = state.nesting.outer;
  await verifyFolder();
}

/** Last part of a folder path: "D:\\Shoots\\Wedding" -> "Wedding". */
function folderName(p) {
  const parts = String(p || '').split(/[\\/]+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : String(p || '');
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
  const ready = !!state.folder && !state.busy && !needsSure() && !state.nesting;
  renderSurvey();
  renderNesting();
  // The steps appear only once a folder has been accepted.
  document.body.classList.toggle('folder-ready', !!state.folder);
  $('btn-select-folder').disabled = state.busy;
  $('btn-verify-path').disabled = state.busy;
  $('btn-lang-toggle').disabled = state.busy;
  // Once orphans are found, "Move to trash" (red) is the next step: "Find" steps back to a plain button.
  const found = !!(state.plans.cleanup && state.plans.cleanup.canExecute);
  $('btn-analyze-cleanup').classList.toggle('btn-primary', !found);
  $('btn-analyze-cleanup').classList.toggle('btn-secondary', found);
  show($('path-verified-badge'), !!state.folder && !needsSure() && !state.nesting, 'inline-block');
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
  renderLostRecords();
  markOutputs();
}

/** L24: steps whose history file is missing. Says which, and whether their folders still hold files. */
function renderLostRecords() {
  const lost = state.folder ? state.lostRecords : [];
  const box = $('lost-records');
  show(box, lost.length > 0, 'block');
  if (!lost.length) return;
  const names = lost.map(l => l.name);
  const folders = names.length > 3 ? names.slice(0, 3).join(', ') + ', …' : names.join(', ');
  const files = lost.reduce((n, l) => n + l.files, 0);
  box.innerHTML = '';
  box.appendChild(el('p', { text: tText('lost-records', { n: lost.length, folders }) }));
  if (files) box.appendChild(el('p', { text: tText('lost-records-files', { n: files }) }));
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
// HISTORY: every operation saved in this folder (read-only; read from the manifests)
// -------------------------------------------------------------------------------------
async function loadHistory() {
  state.historyDetails = {};
  if (!state.folder || !window.api) {
    state.history = [];
    state.historyOpen = null;
    return renderHistory();
  }
  const res = await window.api.listHistory(state.folder);
  state.history = res && res.ok ? res.items : [];
  if (!state.history.some(i => i.batch === state.historyOpen)) state.historyOpen = null;
  if (state.historyOpen) await loadHistoryDetails(state.historyOpen);
  renderHistory();
}

async function loadHistoryDetails(batch) {
  const res = await window.api.historyDetails(state.folder, batch);
  if (res && res.ok) state.historyDetails[batch] = res;
  else state.historyDetails[batch] = { error: errorText(res) };
}

function historyStateKey(status) {
  if (status === 'done' || status === 'undone' || status === 'undo-partial') return 'history-state-' + status;
  return 'history-state-interrupted';
}

function renderHistory() {
  const list = $('history-list');
  list.innerHTML = '';
  if (!state.history.length) {
    list.appendChild(el('p', { cls: 'history-empty', text: t('history-empty') }));
    return;
  }
  for (const item of state.history) {
    const box = el('div', { cls: 'history-item' });
    box.dataset.batch = item.batch;
    const row = el('div', { cls: 'history-row' });
    const what = el('span', { cls: 'history-what' });
    what.appendChild(el('strong', { text: t('op-' + item.operation) }));
    what.appendChild(document.createTextNode(` · ${t('history-files', { count: item.fileCount })} · ${formatDate(item.createdAt)}`));
    row.appendChild(what);
    const badge = el('span', { cls: 'history-badge' + (item.status === 'undone' ? ' undone' : item.status === 'done' ? '' : ' problem'), text: t(historyStateKey(item.status)) });
    row.appendChild(badge);
    if (item.problemCount) row.appendChild(el('span', { cls: 'history-badge problem', text: t('history-problems', { n: item.problemCount }) }));
    const open = state.historyOpen === item.batch;
    const toggle = el('button', { cls: 'link-btn', text: t(open ? 'history-hide-files' : 'history-show-files') });
    toggle.setAttribute('aria-expanded', String(open));
    toggle.addEventListener('click', () => toggleHistoryItem(item.batch));
    row.appendChild(toggle);
    box.appendChild(row);
    if (open) box.appendChild(historyFiles(item.batch));
    list.appendChild(box);
  }
}

/** The files of one operation: before -> after, with a note for files that need attention. */
function historyFiles(batch) {
  const wrap = el('div', { cls: 'history-files' });
  const details = state.historyDetails[batch];
  if (!details) return wrap;
  if (details.error) {
    wrap.appendChild(el('p', { text: details.error }));
    return wrap;
  }
  const tableWrap = el('div', { cls: 'history-table-wrap' });
  const table = el('table', { cls: 'history-table' });
  const head = el('tr');
  // The Note column only appears when a file needs a note (e.g. "not found", "now at …").
  const noteOf = e => {
    const noteKey = 'entry-' + e.state;
    if (!TRANSLATIONS.en[noteKey]) return '';
    const note = t(noteKey, { where: e.foundAt || '' });
    return e.reason && TRANSLATIONS.en['reason-' + e.reason] ? `${note}: ${t('reason-' + e.reason)}` : note;
  };
  const notes = details.entries.map(noteOf);
  const withNotes = notes.some(Boolean);
  for (const key of ['history-col-before', 'history-col-after', ...(withNotes ? ['history-col-note'] : [])]) head.appendChild(el('th', { text: t(key) }));
  table.appendChild(head);
  details.entries.forEach((e, i) => {
    const tr = el('tr');
    tr.appendChild(el('td', { text: e.from }));
    tr.appendChild(el('td', { text: e.to }));
    if (withNotes) tr.appendChild(el('td', { cls: 'state', text: notes[i] }));
    table.appendChild(tr);
  });
  tableWrap.appendChild(table);
  wrap.appendChild(tableWrap);
  const actions = el('div', { cls: 'history-files-actions' });
  if (details.total > details.entries.length) actions.appendChild(el('span', { text: t('history-more', { shown: details.entries.length, total: details.total }) }));
  const csv = el('button', { cls: 'link-btn', text: t('history-open-csv') });
  csv.addEventListener('click', async () => {
    const res = await window.api.openHistoryList(state.folder, batch);
    if (!res.ok) setStatus('history-status', 'warning', [errorText(res)]);
  });
  actions.appendChild(csv);
  wrap.appendChild(actions);
  return wrap;
}

async function toggleHistoryItem(batch) {
  if (state.historyOpen === batch) {
    state.historyOpen = null;
  } else {
    state.historyOpen = batch;
    if (!state.historyDetails[batch]) await loadHistoryDetails(batch);
  }
  renderHistory();
}

/** Opens one operation in History (default: the newest) and scrolls to it. */
async function showInHistory(batch) {
  const target = batch || (state.history[0] && state.history[0].batch);
  if (!target) return $('history-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  state.historyOpen = target;
  if (!state.historyDetails[target]) await loadHistoryDetails(target);
  renderHistory();
  const node = [...$('history-list').children].find(n => n.dataset.batch === target);
  if (node) {
    node.classList.add('highlight');
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => node.classList.remove('highlight'), 2500);
  }
}

/** A real link (not just text) from a result message to its operation in History. */
function historyLink(batch) {
  const a = el('button', { cls: 'link-btn history-link', text: t('history-see-details') });
  a.addEventListener('click', () => showInHistory(batch));
  return a;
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
    state.nesting = res.nesting || null;
    state.lostRecords = res.lostRecords || [];
  }
  updateUI();
  await loadHistory();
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
  // The picker opens next to the folder used last (manual test 2026-12-19).
  const res = await call(() => window.api.selectFolder(state.folder || localStorage.getItem('lastFolder') || null));
  if (!res.ok) return fail('folder-status', res);
  if (res.cancelled) return log(t('log-folder-select-cancel'), 'system');
  $('folder-path').value = res.folderPath;
  await verifyFolder();
}

/** A new folder starts clean: the Rename settings go back to their defaults and the card folds. */
function resetRenameSettings() {
  $('rename-prefix').value = '';
  $('rename-start').value = '1';
  $('rename-sort').selectedIndex = 0;
  $('card-rename').classList.add('folded');
  syncToggles();
}

async function verifyFolder() {
  const previous = state.folder;
  resetResults();
  state.folder = null;
  state.undoable = null;
  state.interrupted = false;
  state.survey = null;
  state.sure = false;
  state.nesting = null;
  state.lostRecords = [];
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
  try { localStorage.setItem('lastFolder', res.resolved); } catch (e) { /* not important */ }
  // Another folder: nothing from the previous one carries over (manual test 2026-12-19).
  if (!previous || previous.toLowerCase() !== res.resolved.toLowerCase()) resetRenameSettings();
  state.undoable = res.undoable;
  state.interrupted = !!res.interrupted;
  state.layout = res.layout || null;
  state.survey = res.survey || null;
  state.sure = !!res.sure;
  state.nesting = res.nesting || null;
  state.lostRecords = res.lostRecords || [];
  state.historyOpen = null;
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
  await loadHistory();
}

// -------------------------------------------------------------------------------------
// STEP 1: RENAME
// -------------------------------------------------------------------------------------
async function analyzeRename() {
  resetResults();
  log(t('log-analyze-start'), 'system');
  const res = await call(() => window.api.analyzeRename(state.folder, $('rename-merge').checked), { button: $('btn-analyze-rename'), statusId: 'rename-status' });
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
  // A19: without Gather, photos in other subfolders are never touched. Say so, and how to include them.
  if (res.outside && res.outside.files) {
    const names = res.outside.folders;
    const folders = names.length > 5 ? names.slice(0, 5).join(', ') + ', …' : names.join(', ');
    notice(box, 'info', 'notice-rename-outside', { n: res.outside.files, folders });
  }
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
    // Must match the analysis (main.js refuses a different choice); changing the checkbox resets the plan.
    merge: plan.merge === true,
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
      log(t('rename-nothing'), 'warning');
      setStatus('rename-status', 'info', [t('rename-nothing')]);
    }
    return;
  }

  const preview = prep.preview.map(p => `${p.from}  →  ${p.to}`);
  const paragraphs = [];
  if (options.merge) paragraphs.push(t('confirm-rename-merge', { folder: folderName(state.folder) }));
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
  unfold($('card-split'));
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
    log(t('split-nothing'), 'warning');
    setStatus('split-status', 'info', [t('split-nothing')]);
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
      [done, failed ? t('status-failures', { n: res.failures.length }) : null, t('status-split-next')], failed ? [historyLink()] : []);
  }
  await refreshFolderState();
}

// -------------------------------------------------------------------------------------
// STEP 3: CLEANUP
// -------------------------------------------------------------------------------------
async function analyzeCleanup() {
  unfold($('card-cleanup'));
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
      // The .xmp note sits right after the RAW's name, where it is seen (manual test 2026-12-19).
      renderReview('cleanup', res.orphans.map(rel => ({ id: rel, label: withXmp.has(rel) ? `${rel}  ${t('review-xmp')}` : rel })), 'review-hint-cleanup');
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
  // With unticked lines, say "4 of the 5", so the number matches what the list showed.
  const paragraphs = [exclude.length
    ? t('confirm-cleanup-text-some', { count: chosen.length, total: plan.orphans.length, trash: TRASH_NAME })
    : t('confirm-cleanup-text', { count: chosen.length, trash: TRASH_NAME })];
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
    ], failed ? [openBtn, historyLink()] : [openBtn]);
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
  const paragraphs = [t('confirm-undo-text', { op: t('op-' + u.operation), date: formatDate(u.createdAt), count: u.fileCount })];
  // L24: a step without its history file can't be undone; say what that means for this Undo.
  if (state.lostRecords.length) paragraphs.push(el('div', { cls: 'notice warning', text: t('confirm-undo-lost', { n: state.lostRecords.length }) }));
  const confirmation = await confirmDialog({
    title: t('confirm-undo-title'),
    paragraphs,
    okLabel: t('confirm-undo-ok'),
    danger: false
  });
  if (confirmation === null) return log(t('log-cancelled'), 'system');

  resetResults();
  const res = await call(() => window.api.undoLast(state.folder, u.batch), { button: $('btn-undo'), statusId: 'history-status' });
  const already = res.alreadyHome ? t('status-undo-already', { n: res.alreadyHome }) : null;
  if (!res.ok) {
    if (res.code === 'HISTORY_GONE' || res.code === 'HISTORY_CHANGED') {
      // L24: say what happened, then show the history as it is now.
      await refreshFolderState();
      const msg = errorText(res);
      log(msg, 'warning');
      return setStatus('history-status', 'warning', [msg, t(state.undoable ? 'undo-next-shown' : 'undo-nothing-left')]);
    }
    fail('history-status', res);
  } else if (res.undoOk) {
    const done = res.restored === 0 && res.alreadyHome
      ? t('log-undo-nothing-moved', { n: res.alreadyHome })
      : t('log-undo-success', { count: res.restored });
    log(done, 'success');
    setStatus('history-status', 'success', [done, res.restored ? already : null]);
  } else if (res.finished) {
    // A14: only files that exist nowhere (e.g. culled JPGs) are missing. The operation is finished,
    // and the next Undo goes to the older operation. L23: not "complete" and not green, because
    // not everything came back.
    const title = t('status-undo-incomplete', { count: res.restored, n: res.problems.length });
    log(title, 'warning');
    res.problems.slice(0, 50).forEach(p => log('  ' + p.file, 'warning'));
    setStatus('history-status', 'warning', [title, t('status-undo-missing', { n: res.problems.length }), already, t('status-undo-closed')], [historyLink(u.batch)]);
  } else {
    log(t('log-undo-partial', { count: res.restored, n: res.problems.length }), 'warning');
    // Say WHY files were not put back, one line per reason (manual test 2026-12-19).
    // A19: files a later step moved elsewhere are found, not lost: say so plainly.
    const counts = { moved: 0, occupied: 0, locked: 0, missing: 0, other: 0 };
    for (const p of res.problems) {
      if (p.code === 'FILE_MOVED_ELSEWHERE') counts.moved++;
      else if (p.code === 'ORIGINAL_OCCUPIED') counts.occupied++;
      else if (['EBUSY', 'EPERM', 'EACCES'].includes(p.code)) counts.locked++;
      else if (p.code === 'FILE_MISSING') counts.missing++;
      else counts.other++;
    }
    setStatus('history-status', 'warning', [t('status-undo-partial', { count: res.restored, n: res.problems.length }),
      counts.moved ? t('status-undo-moved', { n: counts.moved }) : null,
      counts.occupied ? t('status-undo-occupied', { n: counts.occupied }) : null,
      counts.locked ? t('status-undo-locked', { n: counts.locked }) : null,
      counts.missing ? t('status-undo-missing', { n: counts.missing }) : null,
      counts.other ? t('status-undo-other', { n: counts.other }) : null, already], [historyLink(u.batch)]);
    res.problems.slice(0, 50).forEach(p => {
      const key = TRANSLATIONS.en['problem-' + p.code] ? 'problem-' + p.code : 'problem-other';
      log('  ' + t(key, { file: p.file, code: p.code, where: p.foundAt || '' }), 'warning');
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
      <p>Numery odpowiadają krokom w głównym oknie.</p>
      <div class="about-steps">
        <div class="about-step" id="about-rename"><span class="about-step-num">1</span><div><strong>Zmiana nazw</strong> <span class="about-step-tag">opcjonalny</span><p>Każde zdjęcie leżące bezpośrednio w wybranym folderze (i w jego folderach JPG/HEIF/RAW) dostaje nazwę z Twoim prefiksem i numerem (np. Ślub_1.jpg + Ślub_1.arw + Ślub_1.xmp), więc nazwy z kilku aparatów lub kart się nie powtarzają. Zdjęcia w innych podfolderach zostają bez zmian, chyba że zaznaczysz „Zbierz zdjęcia z podfolderów”: wtedy trafiają do wybranego folderu i też dostają nowe nazwy, a puste foldery trafiają do folderu kosza. Kolejność wg czasu wykonania bierze datę z EXIF, a gdy jej brak, datę pliku.</p></div></div>
        <div class="about-step" id="about-split"><span class="about-step-num">2</span><div><strong>Rozdziel JPG / RAW</strong> <span class="about-step-tag">opcjonalny</span><p>Pliki leżące bezpośrednio w folderze trafiają do podfolderów <code>JPG</code>, <code>HEIF</code> i <code>RAW</code> (pliki .xmp razem ze swoimi RAW). Jeśli jakaś nazwa jest już zajęta, nic nie zostanie przeniesione. Rozdzielasz pliki samodzielnie? Pomiń krok 2. Nazwy folderów są dowolne (np. <code>JPEG</code> i <code>NEF</code>): program szuka jednego folderu tylko z plikami RAW i folderu tylko z JPG/HEIF, a gdy nie ma pewności, pyta, które wybrać.</p></div></div>
        <div class="about-step" id="about-cull"><span class="about-step-num about-step-num-plain" aria-hidden="true">★</span><div><strong>Selekcja</strong> <span class="about-step-tag">w przeglądarce zdjęć</span><p>Otwórz folder <code>JPG</code> (lub <code>HEIF</code>) w dowolnej przeglądarce zdjęć i usuń nieudane ujęcia.</p></div></div>
        <div class="about-step" id="about-cleanup"><span class="about-step-num">3</span><div><strong>Sprzątanie osieroconych RAW</strong><p>Program sprawdza pliki w folderze <code>RAW</code> i przenosi do folderu <code>${TRASH_NAME}</code> każdy RAW, który nie ma JPG/HEIF o tej samej nazwie. RAW zostaje, jeśli JPG/HEIF o jego nazwie leży gdziekolwiek w folderze (np. w <code>Selects</code>) albo jeśli JPG o innej nazwie zrobiono w tej samej chwili. Zdjęcia, które od początku miały tylko RAW, też zostaną przeniesione, więc przed potwierdzeniem sprawdź listę.</p></div></div>
        <div class="about-step" id="about-done"><span class="about-step-num about-step-num-plain" aria-hidden="true">✓</span><div><strong>Na koniec</strong><p>Sprawdź wynik. Gdy masz pewność, możesz sam usunąć folder <code>${TRASH_NAME}</code>. To usuwa przeniesione pliki RAW i historię zmian, więc potem nie da się już niczego cofnąć w programie.</p></div></div>
      </div>

      <h4>Bezpieczeństwo Twoich zdjęć</h4>
      <ul class="about-list">
        <li><strong>Nic nie jest kasowane</strong>: pliki są tylko przenoszone, nigdy nadpisywane, do folderu <code>${TRASH_NAME}</code> wewnątrz wybranego folderu. Przenoszone są tylko zdjęcia i ich pliki .xmp; filmy i inne pliki zostają na miejscu.</li>
        <li><strong>Cofnij</strong>: zanim jakikolwiek plik zostanie przeniesiony, każdy krok zapisuje dokładną listę zmian we własnym folderze wewnątrz folderu kosza (history.json, który czyta program, i history.csv, ta sama lista dla Excela). Przycisk Cofnij przywraca pliki, zaczynając od ostatniego kroku, także po awarii lub braku prądu. Historia na dole okna pokazuje każdy krok i jego pliki. Działa, dopóki istnieje folder kosza: jego usunięcie jest ostateczne.</li>
        <li><strong>Jedna sesja, jedna historia</strong>: historia folderu jest zapisana w jego folderze <code>${TRASH_NAME}</code>. Jeśli folder wyżej lub podfolder ma już własną historię, kroki są w tym folderze zablokowane (Cofnij nadal działa), żeby Cofnij nigdy się nie pomyliło. Praca w tamtym folderze skończona? Usuń jego folder <code>${TRASH_NAME}</code>: to kończy jego historię (i usuwa odłożone w nim pliki RAW).</li>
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
      <p>Program nigdy sam nie sprawdza aktualizacji, bo nigdy nie łączy się z internetem. To obietnica, która chroni Twoją prywatność. Twoja wersja jest podana na dole okna. <a href="${UPDATES_URL}" target="_blank" rel="noopener">Sprawdź najnowszą wersję na stronie programu</a> (otworzy się w przeglądarce; najnowsza wersja jest podana przy przycisku pobierania). Jeśli jest nowsza, pobierz ją tak jak za pierwszym razem (za darmo) i zainstaluj na starą. Twoje ustawienia zostaną.</p>

      <h4>Wsparcie</h4>
      <p>Program jest darmowy i taki zostanie. Jeśli oszczędza Ci czas, możesz <a href="${DONATE_URL}" target="_blank" rel="noopener">wesprzeć jego utrzymanie darowizną na Ko-fi</a> (strona otworzy się w przeglądarce). Dziękuję!</p>

      <h4>O autorze</h4>
      <p>Autor: Kacper Rogósz. Stworzyłem ten program na własny użytek, do porządkowania moich sesji zdjęciowych. Nie jestem zawodowym programistą. Program powstał przy pomocy asystentów AI do programowania. Udostępniam go za darmo z nadzieją, że przyda się innym fotografom. Program jest dostarczany „tak jak jest”, bez żadnej gwarancji (licencja MIT). Korzystasz z niego na własną odpowiedzialność.</p>

      <h4>Zgłaszanie błędów i pomysłów</h4>
      <p>Masz błąd do zgłoszenia lub pomysł? Napisz na GitHubie (potrzebne jest darmowe konto): <a href="${BUG_REPORT_URL}" target="_blank" rel="noopener">github.com/kacperrogosz/orphan-raw-cleaner/issues</a>. Nie masz konta na GitHubie? Napisz e-mail: <a href="mailto:${CONTACT_EMAIL}" target="_blank" rel="noopener">${CONTACT_EMAIL}</a></p>
    `;
  }
  return `
    <h4>What it does</h4>
    <p>Orphan Raw Cleaner helps photographers who shoot RAW + JPG (or HEIF). You pick your best shots by deleting the ones you don't want from the light JPG/HEIF files (photographers call this <em>culling</em>). The app then finds the RAW files whose JPG/HEIF you deleted and sets them aside. In the app, "JPG" always means JPG or HEIF. Supported RAW formats: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus/OM System (ORF) and DNG. Other file types are never touched.</p>

    <h4>How it works</h4>
    <p>The numbers match the steps in the main window.</p>
    <div class="about-steps">
        <div class="about-step" id="about-rename"><span class="about-step-num">1</span><div><strong>Rename</strong> <span class="about-step-tag">optional</span><p>Every photo directly in the chosen folder (and in its own JPG/HEIF/RAW folders) gets your prefix plus a number (e.g. Wedding_1.jpg + Wedding_1.arw + Wedding_1.xmp), so names from several cameras or cards never clash. Photos in other subfolders are left as they are, unless you tick "Gather photos from subfolders": then they're moved into the chosen folder and renamed too, and folders left empty go to the trash folder. "By capture time" uses the EXIF date, or the file date if there is none.</p></div></div>
        <div class="about-step" id="about-split"><span class="about-step-num">2</span><div><strong>Split JPG / RAW</strong> <span class="about-step-tag">optional</span><p>Files lying directly in the folder are moved into <code>JPG</code>, <code>HEIF</code> and <code>RAW</code> subfolders (.xmp files go with their RAW). If any name is already taken, nothing is moved. Splitting by hand? Skip step 2. Any folder names work (e.g. <code>JPEG</code> and <code>NEF</code>): the app looks for one folder with only RAW files and a folder with only JPG/HEIF files, and asks you to pick when it isn't sure.</p></div></div>
        <div class="about-step" id="about-cull"><span class="about-step-num about-step-num-plain" aria-hidden="true">★</span><div><strong>Cull</strong> <span class="about-step-tag">in your photo viewer</span><p>Open the <code>JPG</code> (or <code>HEIF</code>) folder in any photo viewer and delete the shots you don't want.</p></div></div>
        <div class="about-step" id="about-cleanup"><span class="about-step-num">3</span><div><strong>Clean up orphaned RAWs</strong><p>The app checks the files in the <code>RAW</code> folder and moves each RAW without a JPG/HEIF of the same name to the <code>${TRASH_NAME}</code> folder. A RAW is kept if a JPG/HEIF with its name is anywhere in the folder (for example in <code>Selects</code>), or if a JPG with a different name was shot at the same moment. Shots that only ever had a RAW are moved too, so check the list before you confirm.</p></div></div>
        <div class="about-step" id="about-done"><span class="about-step-num about-step-num-plain" aria-hidden="true">✓</span><div><strong>Afterwards</strong><p>Check the result. Once you're sure, you can delete the <code>${TRASH_NAME}</code> folder yourself. This deletes the moved RAWs and the history of changes, so nothing can be undone in the app after that.</p></div></div>
    </div>

    <h4>Keeping your photos safe</h4>
    <ul class="about-list">
      <li><strong>Nothing is deleted</strong>: files are only moved, never overwritten, into the <code>${TRASH_NAME}</code> folder inside the folder you chose. Only photos and their .xmp files are moved; videos and other files stay where they are.</li>
      <li><strong>Undo</strong>: before any file moves, every step saves an exact list of changes in its own folder inside the trash folder (history.json, read by the app, and history.csv, the same list for Excel). Undo puts files back, newest step first, even after a crash or power cut. History at the bottom of the window shows every step and its files. It works as long as the trash folder exists: deleting it is final.</li>
      <li><strong>One shoot, one history</strong>: the history of a folder is kept in its <code>${TRASH_NAME}</code> folder. If a folder above or a subfolder already has its own history, the steps are locked in this folder (Undo still works), so Undo can never get mixed up. Finished with that other folder? Delete its <code>${TRASH_NAME}</code> folder: that ends its history (and deletes the RAWs set aside in it).</li>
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
    <p>The app never checks for updates by itself, because it never connects to the internet. This is a promise, to protect your privacy. Your version is shown at the bottom of the window. <a href="${UPDATES_URL}" target="_blank" rel="noopener">See the latest version on the website</a> (opens in your web browser; the latest version is shown next to the download button). If it's newer, download it the same way as the first time (it's free) and install it over the old one. Your settings stay.</p>

    <h4>Support</h4>
    <p>The app is free and will stay free. If it saves you time, you can <a href="${DONATE_URL}" target="_blank" rel="noopener">support its maintenance with a donation on Ko-fi</a> (opens in your web browser). Thank you!</p>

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
  for (const [id, key] of [['btn-theme-toggle', 'aria-theme'], ['btn-info-toggle', 'aria-about'], ['btn-modal-close', 'aria-close'], ['btn-confirm-close', 'aria-close'], ['btn-report-close', 'aria-close'], ['btn-updates-close', 'aria-close']]) {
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
  renderHistory();
}

/** Texts of the fold/unfold buttons follow their state (set in markOutputs). */
function syncToggles() {
  markOutputs();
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
  // About always opens at the top; "How it works" under a step opens at that step's section
  // (manual test 2026-12-19: it used to open wherever it was last scrolled to).
  const open = e => {
    e.preventDefault();
    returnFocus = document.activeElement;
    modal.style.display = 'flex';
    const body = $('modal-body-content');
    body.scrollTop = 0;
    const section = e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.section : null;
    const target = section ? document.getElementById('about-' + section) : null;
    if (target) {
      body.scrollTop = Math.max(0, target.offsetTop - body.offsetTop - 12);
      target.classList.add('highlight');
      setTimeout(() => target.classList.remove('highlight'), 2000);
    }
    $('btn-modal-close').focus({ preventScroll: true });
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

/** "Report a bug": a small window with two choices, email or GitHub. */
function initReport() {
  const modal = $('report-modal');
  let returnFocus = null;
  const open = e => {
    e.preventDefault();
    returnFocus = document.activeElement;
    modal.style.display = 'flex';
    $('report-email').focus();
  };
  const close = () => {
    if (modal.style.display === 'none') return;
    modal.style.display = 'none';
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
  };
  $('btn-report').addEventListener('click', open);
  $('btn-report-close').addEventListener('click', close);
  // Copy buttons: work even when Windows has no email program set up.
  const copy = (btn, text) => async () => {
    const res = await window.api.copyText(text);
    if (!res || !res.ok) return;
    btn.textContent = t('report-copied');
    setTimeout(() => { btn.textContent = t('report-copy'); }, 1500);
  };
  $('btn-copy-email').addEventListener('click', e => copy(e.currentTarget, CONTACT_EMAIL)());
  $('btn-copy-version').addEventListener('click', e => copy(e.currentTarget, 'Orphan Raw Cleaner ' + $('report-version').textContent)());
  // Choosing one opens it outside the app (main.js), then the window closes.
  $('report-email').addEventListener('click', () => setTimeout(close, 0));
  $('report-github').addEventListener('click', () => setTimeout(close, 0));
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  window.addEventListener('keydown', e => {
    if (modal.style.display === 'none') return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') trapFocus(e, modal);
  });
}

/** "Check for updates" (L20): a small window with the version and a button that opens the website. */
function initUpdates() {
  const modal = $('updates-modal');
  let returnFocus = null;
  const open = e => {
    e.preventDefault();
    returnFocus = document.activeElement;
    modal.style.display = 'flex';
    $('updates-website').focus();
  };
  const close = () => {
    if (modal.style.display === 'none') return;
    modal.style.display = 'none';
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
  };
  $('btn-updates').addEventListener('click', open);
  $('btn-updates-close').addEventListener('click', close);
  // The website opens outside the app (main.js), then the window closes.
  $('updates-website').addEventListener('click', () => setTimeout(close, 0));
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  window.addEventListener('keydown', e => {
    if (modal.style.display === 'none') return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') trapFocus(e, modal);
  });
}

function initFolds() {
  for (const id of ['btn-rename-setup', 'btn-fold-split', 'btn-fold-cleanup']) {
    $(id).addEventListener('click', e => {
      e.currentTarget.closest('.op-card').classList.toggle('folded');
      markOutputs();
    });
  }
}

// -------------------------------------------------------------------------------------
// START
// -------------------------------------------------------------------------------------
async function init() {
  initLanguage();
  initTheme();
  initAbout();
  initReport();
  initUpdates();
  initFolds();

  if (!window.api) {
    show($('no-api-warning'), true, 'block');
    updateUI();
    return;
  }

  const info = await window.api.appInfo();
  if (info && info.ok) {
    $('app-version').textContent = 'v' + info.version;
    $('report-version').textContent = info.version;
    $('updates-version').textContent = info.version;
  }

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
  $('btn-open-outer').addEventListener('click', openOuterFolder);
  $('btn-open-trash').addEventListener('click', openTrash);
  $('rename-prefix').addEventListener('input', updateUI);
  // "Gather" changes what Rename touches (A19), so an earlier analysis no longer applies.
  $('rename-merge').addEventListener('change', () => { if (state.plans.rename) { resetResults(); updateUI(); } });

  updateUI();
  log(t('log-app-loaded'), 'success');
  log(t('log-app-welcome'), 'info');
}

init();
