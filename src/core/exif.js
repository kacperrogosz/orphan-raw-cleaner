'use strict';

const fs = require('fs').promises;

/**
 * Does a TIFF header start here? Standard "II*\0" / "MM\0*", plus the variants RAW formats use:
 * Panasonic RW2 "IIU\0", Olympus ORF "IIRO" / "IIRS" / "MMOR".
 */
function isTiffHeader(b, i) {
  if (b[i] === 0x49 && b[i + 1] === 0x49) {
    return (b[i + 2] === 0x2A && b[i + 3] === 0x00) || (b[i + 2] === 0x55 && b[i + 3] === 0x00) ||
      (b[i + 2] === 0x52 && (b[i + 3] === 0x4F || b[i + 3] === 0x53));
  }
  if (b[i] === 0x4D && b[i + 1] === 0x4D) {
    return (b[i + 2] === 0x00 && b[i + 3] === 0x2A) || (b[i + 2] === 0x4F && b[i + 3] === 0x52);
  }
  return false;
}

/**
 * Reads the capture time from one TIFF block. The date is in the EXIF sub-directory (JPG, ARW,
 * NEF, RAF, ORF, RW2...), or directly in the first directory (Canon CR3 keeps its EXIF directory
 * as a separate small TIFF block, "CMT2"). Returns null when this block has no capture time.
 */
function readTiffDates(buffer, tiffOffset) {
  if (tiffOffset + 8 > buffer.length) return null;
  const isLittle = buffer[tiffOffset] === 0x49;
  const u16 = o => (isLittle ? buffer.readUInt16LE(o) : buffer.readUInt16BE(o));
  const u32 = o => (isLittle ? buffer.readUInt32LE(o) : buffer.readUInt32BE(o));

  const readAscii = entry => {
    const type = u16(entry + 2);
    const count = u32(entry + 4);
    if (type !== 2 || count > 64) return null;
    const dataOffset = count <= 4 ? entry + 8 : tiffOffset + u32(entry + 8);
    if (dataOffset + count > buffer.length) return null;
    return buffer.toString('ascii', dataOffset, dataOffset + count).replace(/\0/g, '').trim();
  };

  /** Reads one directory: { dateTimeOriginal, subSec, exifPointer }, or null if it looks broken. */
  const readDir = start => {
    if (start < tiffOffset + 8 || start + 2 > buffer.length) return null;
    const count = u16(start);
    if (count === 0 || count > 1000) return null;
    const found = { dateTimeOriginal: null, subSec: null, exifPointer: -1 };
    for (let i = 0, e = start + 2; i < count; i++, e += 12) {
      if (e + 12 > buffer.length) break;
      const tag = u16(e);
      if (tag === 0x8769) found.exifPointer = u32(e + 8);
      else if (tag === 0x9003) found.dateTimeOriginal = readAscii(e);
      else if (tag === 0x9291) found.subSec = readAscii(e);
    }
    return found;
  };

  const ifd0 = readDir(tiffOffset + u32(tiffOffset + 4));
  if (!ifd0) return null;
  if (ifd0.exifPointer >= 0) {
    const exif = readDir(tiffOffset + ifd0.exifPointer);
    if (exif && exif.dateTimeOriginal) return { dateTimeOriginal: exif.dateTimeOriginal, subSec: exif.subSec };
  }
  if (ifd0.dateTimeOriginal) return { dateTimeOriginal: ifd0.dateTimeOriginal, subSec: ifd0.subSec };
  return null;
}

/**
 * Reads DateTimeOriginal + SubSecTimeOriginal from the first TIFF/EXIF block in a buffer that
 * has them. Works for JPG and the TIFF-based RAW formats, including CR3, ORF and RW2.
 * Returns null when nothing usable is found. Every offset is bounds-checked, so a corrupt file
 * can never crash the app, and a date is only accepted if it parses as a real date.
 */
function readExifDates(buffer) {
  let tries = 0;
  for (let i = 0; i < buffer.length - 8 && tries < 32; i++) {
    if (!isTiffHeader(buffer, i)) continue;
    tries++;
    const found = readTiffDates(buffer, i);
    if (found && parseExifDate(found.dateTimeOriginal, found.subSec) !== null) return found;
  }
  return null;
}

/** "2026:06:14 15:30:01" + "123" -> milliseconds since epoch (local time), or null. */
function parseExifDate(dateTimeStr, subSecStr) {
  if (!dateTimeStr) return null;
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(dateTimeStr);
  if (!m) return null;
  // "0000:00:00 00:00:00" (camera clock never set, or a stripped file) and other impossible dates
  // mean "unknown". Treating them as a real date would make unrelated files look simultaneous.
  const [year, month, day] = [+m[1], +m[2], +m[3]];
  if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return null;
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
