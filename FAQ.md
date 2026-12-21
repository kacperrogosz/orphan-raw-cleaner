# Orphan Raw Cleaner: questions and answers

Short answers to what photographers usually worry about before trusting an app with their photos. Something missing? [Ask on GitHub](https://github.com/kacperrogosz/orphan-raw-cleaner/issues) or email hello.krogosz@gmail.com.

**Contents:** [Your photos](#your-photos) · [Undo and the trash folder](#undo-and-the-trash-folder) · [Culling and matching](#culling-and-matching) · [Download, install and privacy](#download-install-and-privacy) · [Other questions](#other-questions)

---

## Your photos

### Can this app delete my photos?
No. The app has no delete function: it only **moves** files, and it never overwrites a file. Everything it sets aside goes into a folder called `_OrphanRawCleaner_Trash` inside the session folder you chose. Only you delete that folder, when you're sure.

### Which files does it touch, and which does it never touch?
It works only with photos (JPG, HEIF, and the RAW types listed below) and their `.xmp` sidecar files, and only inside the one folder you choose.

- **Never touched:** videos, documents, other file types, RAW formats it doesn't know, and anything outside the chosen folder.
- **Clean up** looks only at the `RAW` folder. RAW files anywhere else in the session are counted and reported, but never moved.
- **The app creates:** the `JPG`, `HEIF` and `RAW` folders (if you use Split) and the `_OrphanRawCleaner_Trash` folder with its restore records. Subfolders left empty by Rename's "Gather photos from subfolders" option are moved into the trash folder too.

### Does it change my photos (quality, EXIF, edits)?
No. It never opens a photo for writing. It only reads the capture date from the start of each file, then moves or renames the file as a whole. Image data, metadata and file dates stay as they are.

### What if I choose the wrong folder?
The app checks the folder before it lets you do anything.

- **Refused:** whole drives (`D:\`), Windows and program folders, your main user folders themselves (Pictures, Desktop, Documents…), program code folders, and folders containing a Lightroom catalog or a Capture One session.
- **Warning:** if a folder doesn't look like one shoot (many subfolders, many non-photo files, photos taken over more than two weeks, or more than 3,000 shots), the app shows a red warning. All steps stay locked until you tick "I'm sure this folder is one photo shoot".

### Will it break my Lightroom or Capture One catalog?
It can, if the photos are already in a catalog: a catalog loses track of files that are renamed or moved outside it. Use the app **before** you import the photos. The app refuses folders that contain a catalog or a Capture One session, but it can't see a catalog stored somewhere else.

### What happens if the computer crashes or the power goes off mid-operation?
Before the first file moves, the app saves a complete list of planned changes. When you open the folder again, the app shows that an operation was interrupted and blocks every step until you click **Undo**, which puts the files back.

### Can I use it on an external drive, a NAS or a cloud-synced folder?
- **External drive:** yes. Keep it connected until the operation is finished.
- **Network drive / NAS:** not tested yet. A local or external drive is recommended.
- **OneDrive, Dropbox, Google Drive:** wait until syncing has finished before you run Clean up. If the JPG folder is empty, Clean up is blocked. If more than half of the RAWs would be moved, the app warns you and asks you to type the number of files.
- The app never moves files between two different drives.

---

## Undo and the trash folder

### How does Undo work, and how long can I undo?
Every operation (Rename, Split, Clean up) saves a restore record **before** any file moves. **Undo** reverses the newest operation, then the one before it, and so on. It still works after you close the app, restart the PC, or rename or move the session folder. It stops working only when you delete the trash folder (or that operation's subfolder inside it), because the restore record is stored there.

### Can Undo overwrite something?
No. If a file's original place is taken by another file, Undo leaves that file where it is and tells you which one it is.

### When can I delete the trash folder?
When you've checked the moved RAWs and are sure you don't need them (**Open trash folder** shows them). Deleting `_OrphanRawCleaner_Trash` is the only step that frees disk space. **It is final for the app:** it also deletes the history of changes, so Undo can't bring anything back after that. Windows usually puts a deleted folder into its Recycle Bin, but very large folders and some external drives skip the Recycle Bin.

### Can I see exactly what was moved?
Yes. **History** at the bottom of the window lists every step done in this folder, newest first. Click **Show files** to see each file's name and place before and after, and **Open the full list (Excel)** for all of them. The same list is the `history.csv` file in that step's dated subfolder of the trash folder.

### My shoot is split into subfolders (for example one per day). What should I do?
Either choose each day's folder on its own and run the steps there, or choose the main folder and use Rename with **Gather** to bring all the photos into it. Don't mix the two: once a folder has a history of changes, the app locks the steps in any folder above or below it (Undo still works), so Undo can never get mixed up. If you've finished with a folder and deleted its trash folder, it no longer counts. Working on several day folders in one go is planned for a later version.

### Can the app bring back JPGs I deleted while culling?
No. You delete the JPGs yourself, in your own photo viewer. Look for them in the Windows Recycle Bin. That's also why Undo of Split or Rename lists those JPGs as "missing": everything else is put back.

---

## Culling and matching

*Culling* means picking your best shots by deleting the ones you don't want.

### How does the app decide that a RAW is "orphaned"?
A RAW in the `RAW` folder is orphaned when there's no JPG or HEIF with the **same file name** (for example, `DSC01234.ARW` and `DSC01234.JPG`). Before anything moves, you see the full list of file names and confirm it.

### Are the RAWs of my picks safe if I moved the picks to another folder?
Yes. A RAW is kept if a JPG or HEIF with the same name exists anywhere in the session folder: in subfolders of `JPG` (for example `JPG/Best`) or elsewhere (for example `Selects`). The app lists these files so you can check them.

### I renamed some JPGs. Will their RAWs be moved?
Usually not. A RAW is also kept if a JPG with a different name was shot at exactly the same moment (the capture time is read from the file). To be safe, rename JPGs and RAWs together with the app's **Rename** step, or don't rename them at all.

### Some shots have only a RAW, no JPG. What happens to them?
To the app they look orphaned, so Clean up would move them to the trash folder, and they appear by name in the list you confirm. Rename also tells you how many RAW-only shots there are. If you want to keep them, untick them in that list: unticked RAWs stay in the `RAW` folder.

### I culled, but "Find orphaned RAWs" finds nothing.
The JPGs are probably still on disk. For example, Lightroom's "Remove" only takes a photo out of the catalog. Delete the unwanted JPGs from the disk in your photo viewer or in File Explorer. Also check that no copy of them remains elsewhere in the session folder (see the "picks" question above).

### "No folder with JPG or HEIF files found": what does that mean?
Clean up needs a folder with your JPG/HEIF files and a folder with your RAW files, directly inside the session folder. Step 2 (Split) creates them (`JPG`, `HEIF`, `RAW`). If you split the files by hand, any names work, such as `JPEG` and `NEF`: the app uses the folder that holds only RAW files and the folder(s) that hold only JPG/HEIF files. If it isn't sure (for example, two folders with only RAWs), it asks you to pick the two folders. Only RAWs in the RAW folder are ever moved.

### Which cameras and formats are supported?
JPG, HEIF (HEIC, HEIF, HIF), and RAW from Sony (ARW), Canon (CR2, CR3), Nikon (NEF), Fujifilm (RAF), Panasonic (RW2), Olympus/OM System (ORF), plus DNG. Other RAW types (for example Pentax PEF or Nikon NRW) are ignored and never moved. Ask for your format on GitHub.

---

## Download, install and privacy

### Does the app connect to the internet or collect data?
No. It works completely offline, has no account, no ads, no tracking and no update check, and it doesn't open any network connection. Links you click (the FAQ, **Check for updates**, **Donate**, **Report on GitHub**) open in your web browser, and the email link opens your email program. The app remembers only your language, light/dark choice and the last folder you opened, in your Windows user profile.

### Windows says "Windows protected your PC". Is it a virus?
No. Windows shows this for new apps that aren't code-signed yet (signing certificates are expensive, and free signing for open-source projects is given only to well-known projects). Click **More info**: the **Application** line shows the file you downloaded (its name starts with `Orphan-Raw-Cleaner-`), and **Publisher** says "Unknown publisher", which is normal for an app that isn't signed. Then click **Run anyway**. Without an internet connection, Windows shows "SmartScreen can't be reached right now" instead: check the same lines, then click **Run**. Download the app only from its GitHub Releases page.

### How can I check that my download is genuine?
Each release lists a SHA-256 checksum for every file. In your Downloads folder, open PowerShell and run `Get-FileHash ".\<file name>.exe"`. The result must match the checksum on the release page. The source code is public, so anyone can check what the app does.

### Installer or portable version?
- **Installer:** recommended. It installs for your Windows user only (no admin password), adds a Start menu shortcut, and can be uninstalled normally.
- **Portable:** a single `.exe` that runs without installation, from any folder or USB stick.

Both are the same app.

### Does uninstalling touch my photos?
No. Uninstalling removes only the app. Your photos, the `JPG`/`RAW` folders and any `_OrphanRawCleaner_Trash` folders stay where they are.

### How do I get updates?
The app never checks for updates by itself, because it never connects to the internet. This is a promise, to protect your privacy. Click **Check for updates** at the bottom of the window: a small window shows your version, and its **Open website** button opens the app's website in your web browser, where the latest version is shown next to the download button. (In version 1.0.0 the link opens the app's GitHub page instead; the latest version is shown at the top of that page.) If it's newer, download it the same way as the first time (it's free). On GitHub, use **Watch → Custom → Releases**. To update, install the new version over the old one.

---

## Other questions

### Is it really free? Who made it?
Yes. It's free and open source (MIT license). If it saves you time, you can support its maintenance with a donation on Ko-fi (the **Donate** link at the bottom of the app window), but you never have to. It was made by Kacper Rogósz, a photographer, for his own shoots. He isn't a professional programmer and built it with the help of AI coding assistants. That's why safety comes first: automated tests check the safety rules above, and the app was also tested on a copy of a real photo session.

### Is there a Mac version?
No, Windows 10 and 11 (64-bit) only.

### Do I still need a backup?
Yes. Keep a backup of every shoot (for example, keep the memory card until you're done), as with any program that moves files. The app is provided "as is", without warranty (MIT license).

### Where do I report a bug or suggest an idea?
On [GitHub Issues](https://github.com/kacperrogosz/orphan-raw-cleaner/issues) (a free GitHub account is needed), or by email to **hello.krogosz@gmail.com** if you don't have a GitHub account. Security problems: please report them privately, see [SECURITY.md](SECURITY.md).
