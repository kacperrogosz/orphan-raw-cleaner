'use strict';

const fs = require('fs').promises;

/**
 * Reads DateTimeOriginal + SubSecTimeOriginal from the first TIFF/EXIF block found in a buffer.
 * Works for JPG and the TIFF-based RAW formats. Returns null when nothing usable is found.
 * Every offset is bounds-checked, so a corrupt file can never crash the app.
 */
function readExifDates(buffer) {
  let tiffOffset = -1;
  for (let i = 0; i < buffer.length - 4; i++) {
    if ((buffer[i] === 0x49 && buffer[i + 1] === 0x49 && buffer[i + 2] === 0x2A && buffer[i + 3] === 0x00) ||
        (buffer[i] === 0x4D && buffer[i + 1] === 0x4D && buffer[i + 2] === 0x00 && buffer[i + 3] === 0x2A)) {
      tiffOffset = i;
      break;
    }
  }
  if (tiffOffset === -1 || tiffOffset + 8 > buffer.length) return null;

  const isLittle = buffer[tiffOffset] === 0x49;
  const u16 = o => (isLittle ? buffer.readUInt16LE(o) : buffer.readUInt16BE(o));
  const u32 = o => (isLittle ? buffer.readUInt32LE(o) : buffer.readUInt32BE(o));

  let offset = tiffOffset + u32(tiffOffset + 4);
  if (offset + 2 > buffer.length) return null;
  const count0 = u16(offset);
  offset += 2;

  let exifOffset = -1;
  for (let i = 0; i < count0; i++) {
    if (offset + 12 > buffer.length) break;
    if (u16(offset) === 0x8769) {
      exifOffset = u32(offset + 8);
      break;
    }
    offset += 12;
  }
  if (exifOffset === -1) return null;

  let sub = tiffOffset + exifOffset;
  if (sub + 2 > buffer.length) return null;
  const countSub = u16(sub);
  sub += 2;

  const readAscii = entry => {
    const type = u16(entry + 2);
    const count = u32(entry + 4);
    if (type !== 2) return null;
    const dataOffset = count <= 4 ? entry + 8 : tiffOffset + u32(entry + 8);
    if (dataOffset + count > buffer.length) return null;
    return buffer.toString('ascii', dataOffset, dataOffset + count).replace(/\0/g, '').trim();
  };

  let dateTimeOriginal = null;
  let subSec = null;
  for (let i = 0; i < countSub; i++) {
    if (sub + 12 > buffer.length) break;
    const tag = u16(sub);
    if (tag === 0x9003) dateTimeOriginal = readAscii(sub);
    else if (tag === 0x9291) subSec = readAscii(sub);
    sub += 12;
  }
  return { dateTimeOriginal, subSec };
}

/** "2026:06:14 15:30:01" + "123" -> milliseconds since epoch (local time), or null. */
function parseExifDate(dateTimeStr, subSecStr) {
  if (!dateTimeStr) return null;
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(dateTimeStr);
  if (!m) return null;
  let ms = 0;
  const digits = (subSecStr || '').replace(/\D/g, '');
  if (digits.length > 0) ms = parseInt((digits + '00').substring(0, 3), 10);
  const date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], ms);
  const t = date.getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Capture time of a photo file.
 * Returns { time, fromExif } — fromExif=false means the file's modification time was used.
 */
async function getCaptureTime(filePath) {
  let handle;
  try {
    handle = await fs.open(filePath, 'r');
    const buffer = Buffer.alloc(256 * 1024);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const parsed = readExifDates(buffer.subarray(0, bytesRead));
    if (parsed && parsed.dateTimeOriginal) {
      const t = parseExifDate(parsed.dateTimeOriginal, parsed.subSec);
      if (t !== null) return { time: t, fromExif: true };
    }
  } catch (err) {
    // Unreadable header: fall back to the file date below.
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
  try {
    const st = await fs.stat(filePath);
    return { time: st.mtimeMs, fromExif: false };
  } catch (err) {
    return { time: 0, fromExif: false };
  }
}

/** Runs `fn` over items with at most `limit` in flight. */
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

module.exports = { readExifDates, parseExifDate, getCaptureTime, mapLimit };
