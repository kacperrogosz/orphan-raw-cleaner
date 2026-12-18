const http = require('http');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const url = require('url');
const { exec } = require('child_process');

let PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Activity monitoring for auto-shutdown
const STARTUP_TIME = Date.now();
let hasReceivedFirstPing = false;
let lastHealthCheckTime = Date.now();

// MIME types for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml'
};

const JPG_EXTENSIONS = new Set(['.jpg', '.jpeg']);
const RAW_EXTENSIONS = new Set(['.arw', '.cr2', '.cr3', '.nef', '.raf', '.rw2', '.orf', '.dng']);

// Helper to parse JSON body
function getRequestBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve({});
      }
    });
  });
}

// Helper for robust file moving (handles cross-device moves)
async function moveFile(src, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true });
  try {
    await fs.rename(src, dest);
  } catch (err) {
    if (err.code === 'EXDEV') {
      // Fallback for cross-device copy and delete
      await fs.copyFile(src, dest);
      await fs.unlink(src);
    } else {
      throw err;
    }
  }
}

// Helper for robust directory moving with retry on Windows locks (EPERM/EBUSY)
async function moveDir(src, dest, retries = 5, delay = 100) {
  if (fsSync.existsSync(dest)) {
    try {
      const srcFiles = await fs.readdir(src);
      if (srcFiles.length === 0) {
        await fs.rmdir(src);
        return;
      }
    } catch (e) {
      // Fall through to normal rename retry logic if readdir/rmdir fails
    }
  }

  await fs.mkdir(path.dirname(dest), { recursive: true });
  for (let i = 0; i < retries; i++) {
    try {
      await fs.rename(src, dest);
      return; // Success!
    } catch (err) {
      if (err.code === 'EXDEV') {
        // Cross-device folder move: create dest folder and delete source
        await fs.mkdir(dest, { recursive: true });
        await fs.rmdir(src);
        return;
      }
      // If folder is locked by OS/indexer (EPERM/EBUSY), wait and retry
      if ((err.code === 'EPERM' || err.code === 'EBUSY') && i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw err; // Re-throw if it's the last try or another error code
    }
  }
}

// Helper to get drive letter on Windows (e.g. "D:\")
function getDriveRoot(dirPath) {
  const resolved = path.resolve(dirPath);
  const match = resolved.match(/^([a-zA-Z]:\\)/);
  if (match) {
    return match[1];
  }
  // Fallback to path root
  return path.parse(resolved).root;
}

// Helper to recursively get files
async function getAllFiles(dir, fileList = []) {
  const files = await fs.readdir(dir, { withFileTypes: true });
  for (const file of files) {
    const filePath = path.join(dir, file.name);
    if (file.isDirectory()) {
      // Skip hidden directories and Recycle.Bin
      if (file.name.startsWith('.') || file.name.toLowerCase() === 'recycle.bin') {
        continue;
      }
      await getAllFiles(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  }
  return fileList;
}

function readExifDates(buffer) {
  // Find TIFF header
  let tiffOffset = -1;
  for (let i = 0; i < buffer.length - 4; i++) {
    if ((buffer[i] === 0x49 && buffer[i+1] === 0x49 && buffer[i+2] === 0x2A && buffer[i+3] === 0x00) ||
        (buffer[i] === 0x4D && buffer[i+1] === 0x4D && buffer[i+2] === 0x00 && buffer[i+3] === 0x2A)) {
      tiffOffset = i;
      break;
    }
  }
  if (tiffOffset === -1) return null;

  const isLittle = buffer[tiffOffset] === 0x49;
  
  function readUint16(offset) {
    return isLittle ? buffer.readUInt16LE(offset) : buffer.readUInt16BE(offset);
  }
  
  function readUint32(offset) {
    return isLittle ? buffer.readUInt32LE(offset) : buffer.readUInt32BE(offset);
  }

  // Offset of IFD0 from TIFF header
  if (tiffOffset + 8 > buffer.length) return null;
  const ifd0Offset = readUint32(tiffOffset + 4);
  let currentOffset = tiffOffset + ifd0Offset;

  // Read IFD0 entries
  if (currentOffset + 2 > buffer.length) return null;
  const numEntries0 = readUint16(currentOffset);
  currentOffset += 2;

  let exifOffset = -1;
  for (let i = 0; i < numEntries0; i++) {
    if (currentOffset + 12 > buffer.length) break;
    const tag = readUint16(currentOffset);
    if (tag === 0x8769) { // Exif Offset
      exifOffset = readUint32(currentOffset + 8);
      break;
    }
    currentOffset += 12;
  }

  if (exifOffset === -1) return null;

  let subIFDOffset = tiffOffset + exifOffset;
  if (subIFDOffset + 2 > buffer.length) return null;
  const numEntriesSub = readUint16(subIFDOffset);
  subIFDOffset += 2;

  let dateTimeOriginalStr = null;
  let subSecTimeOriginalStr = null;

  for (let i = 0; i < numEntriesSub; i++) {
    if (subIFDOffset + 12 > buffer.length) break;
    const tag = readUint16(subIFDOffset);
    if (tag === 0x9003) { // DateTimeOriginal
      const type = readUint16(subIFDOffset + 2);
      const count = readUint32(subIFDOffset + 4);
      const valOffset = readUint32(subIFDOffset + 8);
      if (type === 2) { // ASCII
        const dataOffset = count <= 4 ? (subIFDOffset + 8) : (tiffOffset + valOffset);
        if (dataOffset + count <= buffer.length) {
          dateTimeOriginalStr = buffer.toString('ascii', dataOffset, dataOffset + count).replace(/\0/g, '').trim();
        }
      }
    } else if (tag === 0x9291) { // SubSecTimeOriginal
      const type = readUint16(subIFDOffset + 2);
      const count = readUint32(subIFDOffset + 4);
      const valOffset = readUint32(subIFDOffset + 8);
      if (type === 2) { // ASCII
        const dataOffset = count <= 4 ? (subIFDOffset + 8) : (tiffOffset + valOffset);
        if (dataOffset + count <= buffer.length) {
          subSecTimeOriginalStr = buffer.toString('ascii', dataOffset, dataOffset + count).replace(/\0/g, '').trim();
        }
      }
    }
    subIFDOffset += 12;
  }

  return { dateTimeOriginalStr, subSecTimeOriginalStr };
}

function parseCaptureDate(dateTimeStr, subSecStr) {
  if (!dateTimeStr) return null;
  const parts = dateTimeStr.split(' ');
  if (parts.length < 2) return null;
  const dateParts = parts[0].split(':');
  const timeParts = parts[1].split(':');
  if (dateParts.length < 3 || timeParts.length < 3) return null;
  
  const year = parseInt(dateParts[0], 10);
  const month = parseInt(dateParts[1], 10) - 1;
  const day = parseInt(dateParts[2], 10);
  const hour = parseInt(timeParts[0], 10);
  const minute = parseInt(timeParts[1], 10);
  const second = parseInt(timeParts[2], 10);
  
  let ms = 0;
  if (subSecStr) {
    let cleanSub = subSecStr.replace(/\D/g, '');
    if (cleanSub.length > 0) {
      if (cleanSub.length === 1) {
        ms = parseInt(cleanSub, 10) * 100;
      } else if (cleanSub.length === 2) {
        ms = parseInt(cleanSub, 10) * 10;
      } else if (cleanSub.length >= 3) {
        ms = parseInt(cleanSub.substring(0, 3), 10);
      }
    }
  }
  
  const dateObj = new Date(year, month, day, hour, minute, second, ms);
  return dateObj.getTime();
}

// Helper to get capture date from file header using EXIF tag parsing and fallback regex
async function getCaptureDate(filePath) {
  try {
    const fd = await fs.open(filePath, 'r');
    // Read first 256 KB of the file
    const buffer = Buffer.alloc(256 * 1024);
    const { bytesRead } = await fd.read(buffer, 0, 256 * 1024, 0);
    await fd.close();
    
    if (bytesRead > 0) {
      // Try to parse using TIFF structure
      const parsed = readExifDates(buffer.subarray(0, bytesRead));
      if (parsed && parsed.dateTimeOriginalStr) {
        const ms = parseCaptureDate(parsed.dateTimeOriginalStr, parsed.subSecTimeOriginalStr);
        if (ms && !isNaN(ms)) {
          return ms;
        }
      }
      
      // Fallback: Regex matches EXIF dates like YYYY:MM:DD HH:MM:SS
      const content = buffer.toString('ascii', 0, bytesRead);
      const regex = /\b(19\d{2}|20\d{2}):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01]) (0\d|1\d|2[0-3]):([0-5]\d):([0-5]\d)\b/g;
      let match;
      let dates = [];
      while ((match = regex.exec(content)) !== null) {
        dates.push(match[0]);
      }
      
      if (dates.length > 0) {
        // Parse the first found date string
        const parts = dates[0].split(' ');
        const dateParts = parts[0].split(':');
        const timeParts = parts[1].split(':');
        const dateObj = new Date(
          parseInt(dateParts[0], 10),
          parseInt(dateParts[1], 10) - 1,
          parseInt(dateParts[2], 10),
          parseInt(timeParts[0], 10),
          parseInt(timeParts[1], 10),
          parseInt(timeParts[2], 10)
        );
        const ms = dateObj.getTime();
        if (!isNaN(ms)) {
          return ms;
        }
      }
    }
  } catch (err) {
    // Ignore and fallback
  }
  // Fallback to mtime
  try {
    const stat = await fs.stat(filePath);
    return stat.mtimeMs;
  } catch (err) {
    return Date.now();
  }
}

// Helper to gather all files and build renamed groups (pairing and sorting)
async function getRenameGroups(resolvedPath) {
  const allFiles = await getAllFiles(resolvedPath);
  const fileDataList = [];
  
  // Read stats and capture dates concurrently with a limit of 50
  const CONCURRENCY_LIMIT = 50;
  for (let i = 0; i < allFiles.length; i += CONCURRENCY_LIMIT) {
    const batch = allFiles.slice(i, i + CONCURRENCY_LIMIT);
    await Promise.all(batch.map(async (filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      if (JPG_EXTENSIONS.has(ext) || RAW_EXTENSIONS.has(ext)) {
        const stat = await fs.stat(filePath);
        const captureDate = await getCaptureDate(filePath);
        fileDataList.push({
          path: filePath,
          ext,
          mtime: stat.mtimeMs,
          captureDate
        });
      }
    }));
  }

  // Step 1: Initial grouping by normalized directory and name stem
  const groups = {};
  for (const file of fileDataList) {
    const parsed = path.parse(file.path);
    const dir = parsed.dir;
    const stem = parsed.name;
    
    let groupDir = dir;
    const parentName = path.basename(dir).toUpperCase();
    if (parentName === 'JPG' || parentName === 'RAW' || parentName === 'ARW') {
      groupDir = path.dirname(dir);
    }
    const key = `${groupDir}|${stem.toLowerCase()}`;
    
    if (!groups[key]) {
      groups[key] = {
        dir: groupDir,
        stem: stem,
        files: [],
        mtime: Infinity
      };
    }
    groups[key].files.push({
      path: file.path,
      ext: file.ext,
      mtime: file.mtime,
      captureDate: file.captureDate
    });
    if (file.captureDate < groups[key].mtime) {
      groups[key].mtime = file.captureDate;
    }
  }

  // Step 2: Time-based pairing for unpaired JPGs and RAWs within each directory
  const dirGroups = {};
  for (const key in groups) {
    const g = groups[key];
    if (!dirGroups[g.dir]) {
      dirGroups[g.dir] = [];
    }
    dirGroups[g.dir].push(g);
  }

  const finalGroupsList = [];

  for (const dir in dirGroups) {
    const list = dirGroups[dir];
    const jpgOnly = [];
    const rawOnly = [];
    const pairsAndOthers = [];

    for (const g of list) {
      const hasJpg = g.files.some(f => JPG_EXTENSIONS.has(f.ext));
      const hasRaw = g.files.some(f => RAW_EXTENSIONS.has(f.ext));
      if (hasJpg && hasRaw) {
        pairsAndOthers.push(g);
      } else if (hasJpg) {
        jpgOnly.push(g);
      } else if (hasRaw) {
        rawOnly.push(g);
      }
    }

    // Sort single lists chronologically by capture date
    jpgOnly.sort((a, b) => a.mtime - b.mtime);
    rawOnly.sort((a, b) => a.mtime - b.mtime);

    const matchedRawKeys = new Set();

    for (const jGroup of jpgOnly) {
      let bestRawGroup = null;
      let minDiff = 90; // ~1/11 seconds threshold (90ms tolerance for 11 fps bursts)

      for (const rGroup of rawOnly) {
        if (matchedRawKeys.has(rGroup.stem)) continue;
        
        const diff = Math.abs(jGroup.mtime - rGroup.mtime);
        if (diff < minDiff) {
          minDiff = diff;
          bestRawGroup = rGroup;
        }
      }

      if (bestRawGroup) {
        // Merge RAW files into JPG group
        jGroup.files.push(...bestRawGroup.files);
        if (bestRawGroup.mtime < jGroup.mtime) {
          jGroup.mtime = bestRawGroup.mtime;
        }
        matchedRawKeys.add(bestRawGroup.stem);
        pairsAndOthers.push(jGroup);
      } else {
        pairsAndOthers.push(jGroup);
      }
    }

    // Remaining unmatched RAWs
    for (const rGroup of rawOnly) {
      if (!matchedRawKeys.has(rGroup.stem)) {
        pairsAndOthers.push(rGroup);
      }
    }

    finalGroupsList.push(...pairsAndOthers);
  }

  return finalGroupsList;
}

// Main Request Handler
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // JSON Response Helper
  const sendJSON = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };

  // API Router
  if (req.method === 'POST') {
    try {
      if (pathname === '/api/health') {
        hasReceivedFirstPing = true;
        lastHealthCheckTime = Date.now();
        return sendJSON({ success: true });
      }

      else if (pathname === '/api/shutdown') {
        sendJSON({ success: true });
        setTimeout(() => {
          console.log('Ręczne wyłączenie serwera na żądanie użytkownika. Zamykanie...');
          process.exit(0);
        }, 500);
        return;
      }

      else if (pathname === '/api/select-folder') {
        const selectedPath = await new Promise((resolve) => {
          const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -Command "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $b = New-Object System.Windows.Forms.Form; $b.TopMost = $true; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'Wybierz folder roboczy dla PhotoManager'; if($f.ShowDialog($b) -eq 'OK') { $f.SelectedPath } else { Write-Output 'CANCEL' }"`;
          
          exec(cmd, (err, stdout, stderr) => {
            if (err) {
              console.error('PowerShell folder dialog error:', err);
              resolve('ERROR');
            } else {
              resolve(stdout.trim());
            }
          });
        });

        if (selectedPath === 'ERROR') {
          return sendJSON({ error: 'Nie udało się otworzyć okna wyboru folderu.' }, 500);
        } else if (selectedPath === 'CANCEL' || !selectedPath) {
          return sendJSON({ cancelled: true });
        } else {
          return sendJSON({ cancelled: false, folderPath: selectedPath });
        }
      }

      else if (pathname === '/api/verify-folder') {
        const { folderPath } = await getRequestBody(req);
        if (!folderPath) {
          return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);
        }
        
        const resolvedPath = path.resolve(folderPath);
        if (fsSync.existsSync(resolvedPath)) {
          const stat = await fs.stat(resolvedPath);
          return sendJSON({ 
            exists: true, 
            isDirectory: stat.isDirectory(),
            resolvedPath: resolvedPath
          });
        } else {
          return sendJSON({ exists: false, isDirectory: false });
        }
      }

      // ==========================================
      // PROCES 1: PODZIAŁ JPG / ARW (SPLIT)
      // ==========================================
      else if (pathname === '/api/analyze-split') {
        const { folderPath } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);

        const files = await fs.readdir(folderPath);
        let jpgCount = 0;
        let arwCount = 0;
        
        for (const file of files) {
          const stat = await fs.stat(path.join(folderPath, file));
          if (stat.isFile()) {
            const ext = path.extname(file).toLowerCase();
            if (JPG_EXTENSIONS.has(ext)) jpgCount++;
            else if (RAW_EXTENSIONS.has(ext)) arwCount++;
          }
        }

        return sendJSON({ success: true, jpgCount, arwCount });
      }

      else if (pathname === '/api/execute-split') {
        const { folderPath } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);

        const files = await fs.readdir(folderPath);
        const log = [];
        let movedJpg = 0;
        let movedArw = 0;

        const jpgDir = path.join(folderPath, 'JPG');
        // Backward compatibility check
        let arwDir = path.join(folderPath, 'RAW');
        if (!fsSync.existsSync(arwDir) && fsSync.existsSync(path.join(folderPath, 'ARW'))) {
          arwDir = path.join(folderPath, 'ARW');
        }

        // Create directories if they do not exist
        await fs.mkdir(jpgDir, { recursive: true });
        await fs.mkdir(arwDir, { recursive: true });

        for (const file of files) {
          const srcPath = path.join(folderPath, file);
          const stat = await fs.stat(srcPath);
          
          if (stat.isFile()) {
            const ext = path.extname(file).toLowerCase();
            let destFolder = null;
            
            if (JPG_EXTENSIONS.has(ext)) {
              destFolder = jpgDir;
              movedJpg++;
            } else if (RAW_EXTENSIONS.has(ext)) {
              destFolder = arwDir;
              movedArw++;
            }

            if (destFolder) {
              let destPath = path.join(destFolder, file);
              
              // Handle conflicts (if file already exists in target)
              if (fsSync.existsSync(destPath)) {
                const parsed = path.parse(file);
                let counter = 1;
                while (fsSync.existsSync(path.join(destFolder, `${parsed.name}_${counter}${parsed.ext}`))) {
                  counter++;
                }
                destPath = path.join(destFolder, `${parsed.name}_${counter}${parsed.ext}`);
                log.push(`Konflikt nazw! Przeniesiono ${file} jako ${parsed.name}_${counter}${parsed.ext}`);
              } else {
                log.push(`Przeniesiono: ${file} -> ${path.basename(destFolder)}/`);
              }
              
              await moveFile(srcPath, destPath);
            }
          }
        }

        return sendJSON({ success: true, movedJpg, movedArw, log });
      }

      // ==========================================
      // PROCES 2: CZYSZCZENIE ARW (CLEANUP)
      // ==========================================
      else if (pathname === '/api/analyze-cleanup') {
        const { folderPath } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);

        const jpgDir = path.join(folderPath, 'JPG');
        // Backward compatibility check
        let arwDir = path.join(folderPath, 'RAW');
        if (!fsSync.existsSync(arwDir) && fsSync.existsSync(path.join(folderPath, 'ARW'))) {
          arwDir = path.join(folderPath, 'ARW');
        }

        if (!fsSync.existsSync(jpgDir) || !fsSync.existsSync(arwDir)) {
          return sendJSON({ 
            success: false, 
            error: 'Nie znaleziono folderów JPG i/lub RAW (lub ARW) w wybranej lokalizacji. Wykonaj najpierw krok 1.' 
          });
        }

        const resolvedPath = path.resolve(folderPath);
        const groupsArray = await getRenameGroups(resolvedPath);

        let jpgCount = 0;
        let arwCount = 0;
        const orphanedArwFiles = [];

        for (const g of groupsArray) {
          const hasJpg = g.files.some(f => JPG_EXTENSIONS.has(f.ext));
          const hasRaw = g.files.some(f => RAW_EXTENSIONS.has(f.ext));
          
          if (hasJpg) {
            jpgCount += g.files.filter(f => JPG_EXTENSIONS.has(f.ext)).length;
          }
          if (hasRaw) {
            arwCount += g.files.filter(f => RAW_EXTENSIONS.has(f.ext)).length;
          }
          if (hasRaw && !hasJpg) {
            for (const file of g.files) {
              if (RAW_EXTENSIONS.has(file.ext)) {
                const relPath = path.relative(arwDir, file.path);
                orphanedArwFiles.push(relPath);
              }
            }
          }
        }

        return sendJSON({ 
          success: true, 
          jpgCount, 
          arwCount, 
          orphanedArwCount: orphanedArwFiles.length,
          orphanedArwFiles 
        });
      }

      else if (pathname === '/api/execute-cleanup') {
        const { folderPath, trashMode } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);

        const jpgDir = path.join(folderPath, 'JPG');
        // Backward compatibility check
        let arwDir = path.join(folderPath, 'RAW');
        if (!fsSync.existsSync(arwDir) && fsSync.existsSync(path.join(folderPath, 'ARW'))) {
          arwDir = path.join(folderPath, 'ARW');
        }

        if (!fsSync.existsSync(jpgDir) || !fsSync.existsSync(arwDir)) {
          return sendJSON({ error: 'Brak folderów JPG i/lub RAW.' }, 400);
        }

        const resolvedPath = path.resolve(folderPath);
        const groupsArray = await getRenameGroups(resolvedPath);

        const log = [];
        let cleanedCount = 0;

        // Resolve Recycle.Bin root
        let recycleBinRoot;
        if (trashMode === 'local') {
          recycleBinRoot = path.join(resolvedPath, 'Recycle.Bin');
        } else {
          const driveRoot = getDriveRoot(resolvedPath);
          recycleBinRoot = path.join(driveRoot, 'Recycle.Bin');
        }

        const sessionName = path.basename(resolvedPath);
        const timestamp = new Date().toISOString()
          .replace(/T/, '_')
          .replace(/\..+/, '')
          .replace(/:/g, '-');
        const trashFolder = path.join(recycleBinRoot, `${sessionName}_${timestamp}`);

        for (const g of groupsArray) {
          const hasJpg = g.files.some(f => JPG_EXTENSIONS.has(f.ext));
          const hasRaw = g.files.some(f => RAW_EXTENSIONS.has(f.ext));

          if (hasRaw && !hasJpg) {
            for (const file of g.files) {
              if (RAW_EXTENSIONS.has(file.ext)) {
                const srcPath = file.path;
                const relPath = path.relative(resolvedPath, srcPath);
                const destPath = path.join(trashFolder, relPath);

                await moveFile(srcPath, destPath);
                log.push(`Przeniesiono do kosza: ${relPath}`);
                cleanedCount++;
              }
            }
          }
        }

        return sendJSON({ 
          success: true, 
          cleanedCount, 
          log,
          recycleBinPath: trashFolder
        });
      }

      // ==========================================
      // PROCES 3: ZMIANA NAZW Z DUPLIKATAMI (RENAME)
      // ==========================================
      else if (pathname === '/api/analyze-rename') {
        const { folderPath } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);

        const resolvedPath = path.resolve(folderPath);
        const groupsArray = await getRenameGroups(resolvedPath);

        let pairsCount = 0;
        let singleJpgCount = 0;
        let singleArwCount = 0;

        for (const g of groupsArray) {
          const hasJpg = g.files.some(f => JPG_EXTENSIONS.has(f.ext));
          const hasArw = g.files.some(f => RAW_EXTENSIONS.has(f.ext));
          if (hasJpg && hasArw) pairsCount++;
          else if (hasJpg) singleJpgCount++;
          else if (hasArw) singleArwCount++;
        }

        return sendJSON({ 
          success: true, 
          totalGroups: groupsArray.length,
          pairsCount,
          singleJpgCount,
          singleArwCount,
          totalFiles: groupsArray.reduce((acc, g) => acc + g.files.length, 0)
        });
      }

      else if (pathname === '/api/execute-rename') {
        const { folderPath, prefix, startNumber, sortOrder, mergeFiles, trashMode } = await getRequestBody(req);
        if (!folderPath) return sendJSON({ error: 'Brak ścieżki folderu.' }, 400);
        if (!prefix) return sendJSON({ error: 'Brak prefixu nowej nazwy.' }, 400);

        const resolvedPath = path.resolve(folderPath);
        const groupsArray = await getRenameGroups(resolvedPath);

        // Sort groups
        if (sortOrder === 'date') {
          groupsArray.sort((a, b) => a.mtime - b.mtime);
        } else {
          groupsArray.sort((a, b) => {
            const dirCompare = a.dir.localeCompare(b.dir);
            if (dirCompare !== 0) return dirCompare;
            return a.stem.localeCompare(b.stem, undefined, { numeric: true, sensitivity: 'base' });
          });
        }

        const log = [];
        let index = parseInt(startNumber, 10) || 1;
        let renamedCount = 0;

        // Perform renaming in a safe two-pass pattern (or into a temp name first)
        // to prevent self-renaming conflicts.
        // First pass: Rename everything to a temporary filename
        const renamePlan = []; // Elements: { originalPath, tempPath, finalPath, ext }
        
        for (const group of groupsArray) {
          const currentNum = index++;
          const paddedNum = String(currentNum); // User requested format suffix _1, _2...
          
          for (const file of group.files) {
            const ext = file.ext;
            let finalDir = mergeFiles ? resolvedPath : path.dirname(file.path);
            
            const finalPath = path.join(finalDir, `${prefix}_${paddedNum}${ext}`);
            const tempPath = path.join(file.path + `.tmprename`);
            
            renamePlan.push({
              originalPath: file.path,
              tempPath,
              finalPath,
              originalName: path.basename(file.path),
              finalName: `${prefix}_${paddedNum}${ext}`
            });
          }
        }

        // Pass 1: Rename to temporary names
        for (const item of renamePlan) {
          try {
            await fs.rename(item.originalPath, item.tempPath);
          } catch (e) {
            log.push(`Błąd tymczasowej zmiany nazwy pliku ${item.originalName}: ${e.message}`);
          }
        }

        // Pass 2: Rename from temp to final names
        for (const item of renamePlan) {
          try {
            // Ensure final directory exists (especially if merging)
            await fs.mkdir(path.dirname(item.finalPath), { recursive: true });
            
            // Handle conflicts in case final path already exists somehow
            let dest = item.finalPath;
            if (fsSync.existsSync(dest)) {
              const parsed = path.parse(dest);
              let counter = 1;
              while (fsSync.existsSync(path.join(parsed.dir, `${parsed.name}_conf${counter}${parsed.ext}`))) {
                counter++;
              }
              dest = path.join(parsed.dir, `${parsed.name}_conf${counter}${parsed.ext}`);
            }

            await moveFile(item.tempPath, dest);
            log.push(`Zmieniono nazwę: ${item.originalName} -> ${path.basename(dest)}`);
            renamedCount++;
          } catch (e) {
            log.push(`Błąd finalnej zmiany nazwy pliku ${item.originalName}: ${e.message}`);
            // Attempt rollback
            try {
              if (fsSync.existsSync(item.tempPath)) {
                await fs.rename(item.tempPath, item.originalPath);
              }
            } catch (re) {
              log.push(`Błąd wycofania zmian dla ${item.originalName}: ${re.message}`);
            }
          }
        }

        // Cleanup empty folders if merged
        if (mergeFiles) {
          const originalFolders = new Set();
          for (const item of renamePlan) {
            originalFolders.add(path.dirname(item.originalPath));
          }

          console.log('[DEBUG] originalFolders list:', Array.from(originalFolders));
          console.log('[DEBUG] resolvedPath:', resolvedPath);

          // Resolve Recycle.Bin root
          let recycleBinRoot;
          if (trashMode === 'local') {
            recycleBinRoot = path.join(resolvedPath, 'Recycle.Bin');
          } else {
            const driveRoot = getDriveRoot(resolvedPath);
            recycleBinRoot = path.join(driveRoot, 'Recycle.Bin');
          }

          const sessionName = path.basename(resolvedPath);
          const timestamp = new Date().toISOString()
            .replace(/T/, '_')
            .replace(/\..+/, '')
            .replace(/:/g, '-');
          const trashFolder = path.join(recycleBinRoot, `${sessionName}_${timestamp}`);

          // Sort folders by length of path descending (deepest first)
          const foldersToCheck = Array.from(originalFolders)
            .filter(f => {
              // Normalize casing for Windows startsWith comparison
              const fLower = f.toLowerCase();
              const resLower = resolvedPath.toLowerCase();
              const starts = fLower.startsWith(resLower);
              const notEq = fLower !== resLower;
              console.log(`[DEBUG] Folder: ${f}, startsWith resolvedPath: ${starts}, notEqual: ${notEq}`);
              return notEq && starts;
            })
            .sort((a, b) => b.split(path.sep).length - a.split(path.sep).length);

          console.log('[DEBUG] foldersToCheck sorted:', foldersToCheck);

          for (const folder of foldersToCheck) {
            try {
              if (fsSync.existsSync(folder)) {
                const files = await fs.readdir(folder);
                console.log(`[DEBUG] checking folder: ${folder}, files inside:`, files);
                // If directory is empty, move it to Recycle.Bin
                if (files.length === 0) {
                  const relPath = path.relative(resolvedPath, folder);
                  const destFolder = path.join(trashFolder, relPath);
                  
                  // Use robust moveDir helper to handle Windows directory locks (retries up to 5 times)
                  await moveDir(folder, destFolder);
                  log.push(`Przeniesiono pusty folder do kosza: ${relPath}`);
                }
              }
            } catch (err) {
              log.push(`Nie udało się przenieść pustego folderu ${path.basename(folder)}: ${err.message}`);
            }
          }
        }

        return sendJSON({ success: true, renamedCount, log });
      }

      else {
        return sendJSON({ error: 'Nie znaleziono endpointu API.' }, 404);
      }
    } catch (err) {
      console.error(err);
      return sendJSON({ error: `Błąd serwera: ${err.message}` }, 500);
    }
  }

  // GET Router (Static Files)
  if (req.method === 'GET') {
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    
    // Safety check - prevent directory traversal outside public
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Dostęp zabroniony.');
    }

    try {
      if (fsSync.existsSync(filePath)) {
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const content = await fs.readFile(filePath);
        
        // Prevent browser caching of static files (HTML, CSS, JS)
        res.writeHead(200, { 
          'Content-Type': contentType,
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        });
        res.end(content);
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Nie znaleziono pliku.');
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Błąd serwera: ${err.message}`);
    }
  }
});

let onServerReadyCallback = null;

function startServer(port, callback) {
  if (typeof callback === 'function') {
    onServerReadyCallback = callback;
  }
  server.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(`===================================================`);
    console.log(`   PhotoManager serwer działa pomyślnie!`);
    console.log(`   Adres: ${url}`);
    console.log(`===================================================`);
    
    // Auto-open browser only when not running inside Electron
    if (process.env.IS_ELECTRON !== 'true') {
      const openCmd = process.platform === 'win32' ? `start ${url}` : 
                      process.platform === 'darwin' ? `open ${url}` : 
                      `xdg-open ${url}`;
                      
      exec(openCmd, (err) => {
        if (err) {
          console.log(`Nie udało się automatycznie otworzyć przeglądarki. Wejdź ręcznie na: ${url}`);
        }
      });
    }

    if (onServerReadyCallback) {
      onServerReadyCallback(port);
      onServerReadyCallback = null;
    }
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`[Warning] Port ${PORT} jest zajęty. Próba uruchomienia na porcie ${PORT + 1}...`);
    PORT++;
    startServer(PORT);
  } else {
    console.error('Błąd serwera:', err);
  }
});

// Periodic check for tab closed (auto-shutdown if inactive for more than 20 seconds) - only for standalone browser mode
if (process.env.IS_ELECTRON !== 'true') {
  setInterval(() => {
    const now = Date.now();
    if (!hasReceivedFirstPing) {
      // Grace period of 30 seconds at startup for the first connection
      if (now - STARTUP_TIME > 30000) {
        console.log('Brak połączenia początkowego w ciągu 30 sekund. Zamykanie serwera...');
        process.exit(0);
      }
    } else {
      // If the browser tab was closed and we missed pings for more than 20 seconds
      if (now - lastHealthCheckTime > 20000) {
        console.log('Brak aktywnych kart przeglądarki przez 20 sekund. Zamykanie serwera...');
        process.exit(0);
      }
    }
  }, 10000);
}

if (require.main === module) {
  startServer(PORT);
}

module.exports = {
  startServer,
  server
};
