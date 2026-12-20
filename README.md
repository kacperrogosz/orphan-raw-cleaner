<img src="docs/images/icon.png" alt="" width="96" align="left">

# Orphan Raw Cleaner

**Cull your JPGs, and the matching RAWs follow.**

<br clear="left">

**Latest version: 1.0.0** · **[Download free](https://github.com/kacperrogosz/orphan-raw-cleaner/releases/latest)** ([which file?](#download)) · [Website](https://kacperrogosz.github.io/orphan-raw-cleaner/) · Windows 10/11 (64-bit) · [FAQ](FAQ.md)

A free Windows app for photographers who shoot RAW + JPG (or RAW + HEIF). Pick your best shots by deleting the ones you don't want from the light JPG files, in any photo viewer (photographers call this *culling*). The app then finds every RAW whose JPG is gone (an "orphaned" RAW) and moves it to a trash folder inside the shoot folder. **Nothing is ever deleted, and every step can be undone.**

![Demo: Orphan Raw Cleaner finds the 14 RAWs whose JPG was deleted and moves them to a trash folder; the RAW folder then matches the JPG folder](docs/images/demo.gif)

![Orphan Raw Cleaner: choose a shoot folder, then Rename, Split and Clean up](docs/images/screenshot.png)

## How it works

The numbers are the app's own steps. Culling is done by you, outside the app, between steps 2 and 3.

- **First:** copy one shoot from your memory card(s) into a folder, and choose that folder in the app.
- **1 · Rename** *(optional)*: gives every shot a numbered name, such as `Wedding_1.jpg` + `Wedding_1.arw` + `Wedding_1.xmp`. This is useful with several cameras or cards. It renames photos directly in the chosen folder; tick **Gather** to bring photos from subfolders into it and rename them too.
- **2 · Split JPG / RAW** *(optional)*: moves the files into `JPG`, `HEIF` and `RAW` subfolders (`.xmp` files go with their RAW). Split by hand already? Any folder names work (e.g. `JPEG` and `NEF`); the app asks you to pick the folders if it isn't sure.
- **Cull** *(you, outside the app)*: open the `JPG` folder in any photo viewer and delete the shots you don't want.
- **3 · Clean up orphaned RAWs**: the RAWs of the deleted shots move to `_OrphanRawCleaner_Trash`.
- **Afterwards:** check the result. Once you're sure, delete `_OrphanRawCleaner_Trash` yourself to free the space. This also deletes the history of changes, so nothing can be undone in the app after that.

Supported: JPG, HEIF (HEIC/HEIF/HIF) and RAW from Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus/OM System (ORF) and DNG.

## Your photos are safe

- **Nothing is deleted.** Files are only moved, never overwritten, and only inside the folder you chose. Only you delete the trash folder.
- **Undo for every step.** Before any file moves, the app saves a restore record (`history.json` + `history.csv`, readable in Excel). **Undo** puts files back, newest step first, even after a crash, a power cut or a restart.
- **You see everything first.** Each step shows what it will change (every RAW to be moved is listed by name) and waits for your OK. Big or unusual changes (over 1,000 files, or more than half of all RAWs) need you to type the number of files.
- **You choose what moves.** Rename, Split and Clean up list every shot (or RAW) with a tick box: untick anything you want to leave exactly where it is.
- **Your picks are protected.** A RAW is kept if a JPG/HEIF with the same name exists anywhere in the shoot folder (for example in `JPG/Best` or `Selects`), or if a JPG was shot at the same moment. Clean up only looks inside the `RAW` folder.
- **Wrong-folder protection.**
  - Refused: whole drives, Windows and program folders, main user folders (Pictures, Desktop…), code folders, and folders with a Lightroom catalog or Capture One session.
  - Folders that don't look like one shoot get a warning and need an extra "I'm sure" tick.
- **No surprises.** Clean up is blocked when the JPG folder is empty. If anything in the folder changed after the app checked it, nothing happens.
- **Only photos are touched.** Videos, documents and unknown file types stay where they are. The image data and metadata of your photos are never changed.
- **Offline and private.** No internet connection, no account, no tracking.
- **Tested and open.** Automated tests check these rules, and the app was tested on a copy of a real shoot. Anyone can read the code here.

Still, always keep a backup of your photos (for example, the memory card) before using any program that moves files. The app is provided "as is", without warranty (see [LICENSE](LICENSE)).

## Download

Free, for Windows 10/11 (64-bit):

1. Open the **[latest release](https://github.com/kacperrogosz/orphan-raw-cleaner/releases/latest)**.
2. Scroll down to **Assets** and click **`Orphan-Raw-Cleaner-Setup-1.0.0.exe`** (the installer). It downloads like any other file.
3. Open the downloaded file and follow the installer.

Every release also lists `SHA256SUMS.txt`, the checksums of the files.

Two versions:

- **Installer** (`Orphan-Raw-Cleaner-Setup-1.0.0.exe`, recommended): installs for your user only, no admin password needed.
- **Portable** (`Orphan-Raw-Cleaner-Portable-1.0.0.exe`): runs without installing, from any folder or USB stick. Starts a little slower.

**"Windows protected your PC"?** The app isn't code-signed yet, so Windows warns about it. That's expected. Click **More info**: the **Application** line shows the file you downloaded (its name starts with `Orphan-Raw-Cleaner-`), and **Publisher** says "Unknown publisher", which is normal for an app that isn't signed. Then click **Run anyway**. Without an internet connection, Windows shows "SmartScreen can't be reached right now" instead: check the same lines, then click **Run**. Optional: to check that your file is genuine, compare its SHA-256 checksum (`Get-FileHash` in PowerShell) with the one on the release page.

Uninstalling removes only the app, never your photos or trash folders.

## Questions

Read the **[FAQ](FAQ.md)**: is it safe, how Undo works, Lightroom catalogs, crashes, cloud folders, privacy and more.

**Known limitations**

- Undo goes newest-first, one step at a time.
- The app never empties its trash folder: you do.
- Shots that only ever had a RAW (no JPG) look orphaned to Clean up. They're listed by name before anything moves.
- Files are never moved between two different drives.
- Only one copy of the app can run at a time.

## Reporting bugs and ideas

Please use [GitHub Issues](https://github.com/kacperrogosz/orphan-raw-cleaner/issues) (a free GitHub account is needed). No GitHub account? Email **hello.krogosz@gmail.com** instead. Security problems: see [SECURITY.md](SECURITY.md).

## Privacy

Orphan Raw Cleaner doesn't collect or send any personal data. It runs only on your computer and opens no network connection. It remembers only your language, light/dark choice and the last folder you opened, in your Windows user profile.

## For developers

Requires [Node.js](https://nodejs.org/) 22 or newer.

```
npm ci          # install dependencies
npm start       # run the app (or double-click start.bat)
npm test        # run the safety tests
npm run dist    # build the installer and portable .exe into dist/ (or build.bat)
```

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Committers and reviewers: [Kacper Rogósz](https://github.com/kacperrogosz)
- Approvers: [Kacper Rogósz](https://github.com/kacperrogosz)

Release files are built automatically by [GitHub Actions](.github/workflows/build.yml) from this repository's source code, and each signing request is approved by hand. Signed releases start with a version after 1.0.0; until then, the files are unsigned.

Privacy: this program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. See [Privacy](#privacy).

## License

[MIT](LICENSE) © 2026 Kacper Rogósz
