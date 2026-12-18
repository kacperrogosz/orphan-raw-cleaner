# Orphan Raw Cleaner

**Cull your JPGs, and the matching RAWs follow.**

Orphan Raw Cleaner is a free Windows app for photographers who shoot RAW + JPG (or RAW + HEIF). You select your keepers by browsing the lightweight JPGs and deleting the shots you don't want. The app then finds every RAW file whose JPG is gone (an "orphaned" RAW). It moves those RAWs to a trash folder inside your session folder, where you can restore them.

> **Status:** being prepared for the first public release (v1.0.0). Not ready for use yet.

## Features

1. **Rename & Merge (optional):** gives every shot in a session consistent numbered names (e.g. `Wedding_1.jpg` + `Wedding_1.arw` + `Wedding_1.xmp`). Useful when you shot with several cameras or memory cards and file names repeat. It can also gather photos from subfolders into one folder.
2. **Split JPG / RAW:** moves JPG files into a `JPG` subfolder, HEIF files into `HEIF`, and RAW files (with their `.xmp` sidecars) into `RAW`.
3. **Clean Up Orphaned RAWs:** after culling the `JPG` (or `HEIF`) folder, finds RAW files without a matching JPG/HEIF and moves them to the `_OrphanRawCleaner_Trash` folder.
4. **Undo:** reverses the last operation, then the one before, and so on.

Supported: JPG, HEIF (HEIC/HIF) and RAW from Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus (ORF) and DNG.

## Typical workflow

1. Copy a photo session from your memory card(s) into one folder.
2. *(Optional)* **Rename & Merge** to get unique, numbered file names.
3. **Split JPG / RAW**.
4. Open the `JPG` folder in any photo viewer and delete the shots you don't want.
5. **Clean Up Orphaned RAWs**: the RAWs of deleted shots move to `_OrphanRawCleaner_Trash`.
6. Check the result. Once you're sure, delete `_OrphanRawCleaner_Trash` yourself.

## Safety

- **Nothing is ever deleted.** Files are only moved, and the trash folder lives inside your session folder.
- **Undo for everything.** Each operation writes a manifest (`manifest.json` + `manifest.csv`) *before* touching any file. Undo uses it to put every file back, even after a crash or power loss.
- **Analyze, then confirm.** Every operation shows exactly what it will do and waits for your confirmation. Large or unusual changes (over 1000 files, or more than half of all RAWs) require typing the number of files.
- **Safety locks.**
  - Whole drives, system folders and main user folders can't be selected.
  - Cleanup is blocked when the JPG/HEIF folder is empty.
  - Files are never overwritten.
  - If anything in the folder changed after the analysis, nothing happens.
- **Offline and private.** No internet connection, no accounts, no telemetry.
- **Tested.** Automated tests check these guarantees (`npm test`).
- **Open source.** Anyone can read the code in this repository.

Always keep a backup of your photos before using any software that moves files.

## Download

Coming soon on the [Releases](https://github.com/kacperrogosz/orphan-raw-cleaner/releases) page. Windows 10/11 (64-bit).

## Reporting bugs and ideas

Please use [GitHub Issues](https://github.com/kacperrogosz/orphan-raw-cleaner/issues). A free GitHub account is needed. Security problems: see [SECURITY.md](SECURITY.md).

## For developers

Requires [Node.js](https://nodejs.org/) 22 or newer.

```
npm ci          # install dependencies
npm start       # run the app (or double-click start.bat)
npm test        # run the safety tests
npm run dist    # build the installer and portable .exe into dist/ (or build.bat)
```

## License

[MIT](LICENSE) © 2026 Kacper Rogósz
