# Orphan Raw Cleaner

**Cull your JPGs, and the matching RAWs follow.**

Orphan Raw Cleaner is a free Windows app for photographers who shoot RAW + JPG. You select your keepers by browsing the lightweight JPGs and deleting the shots you don't want. The app then finds every RAW file whose JPG is gone (an "orphaned" RAW). It moves those RAWs to a trash folder inside your session folder, where you can restore them.

> **Status:** being prepared for the first public release (v1.0.0). Not ready for use yet.

## Features

1. **Rename & Merge (optional):** gives every photo in a session consistent numbered names (e.g. `Wedding_1.jpg` + `Wedding_1.arw`). Useful when you shot with several cameras or memory cards and file names repeat. It can also gather photos from subfolders into one folder.
2. **Split JPG / RAW:** moves JPG files into a `JPG` subfolder and RAW files into a `RAW` subfolder.
3. **Clean Up Orphaned RAWs:** after culling the `JPG` folder, finds RAW files without a matching JPG and moves them to a trash folder.

Supported RAW formats: Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus (ORF) and DNG.

## Typical workflow

1. Copy a photo session from your memory card(s) into one folder.
2. *(Optional)* **Rename & Merge** to get unique, numbered file names.
3. **Split JPG / RAW**.
4. Open the `JPG` folder in any photo viewer and delete the shots you don't want.
5. **Clean Up Orphaned RAWs**: the RAWs of deleted shots move to the trash folder.
6. Check the result. Delete the trash folder yourself once you're sure.

## Safety

- **Nothing is permanently deleted.** Files are only moved, and the trash folder lives inside your session folder.
- **Analyze first.** Every operation shows what it will do before it does it.
- **No data collection.** No accounts, no telemetry, no uploading of your files.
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
npm run dist    # build the installer and portable .exe into dist/ (or build.bat)
```

## License

[MIT](LICENSE) © 2026 Kacper Rogósz
