// One event as an .ics file, so iPhone / iPad open their own "Add to Calendar" sheet.
// Android and desktop use the Google Calendar link instead (see googleCalendarUrl in app.js).
const crypto = require('crypto');
const data = require('../events-data.json');

const SITE = 'https://gokids-hk.com/';

function findEvent(id) {
  return (data.events || []).find((ev) => ev.id === id || (ev.aliases || []).includes(id));
}

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function firstOpenDate(ev, today) {
  if (ev.scheduleType === 'dated') return (ev.dates || []).filter((d) => d >= today).sort()[0] || (ev.dates || [])[0];
  if (ev.ongoingRange) return ev.ongoingRange.start > today ? ev.ongoingRange.start : today;
  return today;
}

// RFC 5545 text escaping + 75-octet line folding
function esc(text) {
  return String(text || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function fold(line) {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = '';
  for (const ch of line) {
    if (Buffer.byteLength(current + ch, 'utf8') > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.join('\r\n ');
}

// Hong Kong is UTC+8 all year (no daylight saving), so local times convert to UTC directly.
function hkToUtcStamp(dayIso, hh, mm) {
  const d = new Date(Date.UTC(+dayIso.slice(0, 4), +dayIso.slice(5, 7) - 1, +dayIso.slice(8, 10), +hh - 8, +mm));
  return d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
}

module.exports = (req, res) => {
  const ev = findEvent(typeof req.query.event === 'string' ? req.query.event : '');
  if (!ev) {
    res.status(404).send('event not found');
    return;
  }
  const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : firstOpenDate(ev, today);
  const note = typeof req.query.note === 'string' ? req.query.note.slice(0, 200) : '';

  const special = (ev.specialDates || []).find((s) => s.date === day);
  const timeSource = [special && special.note, ev.primaryTime, ev.dateText].filter(Boolean).join(' ');
  const m = timeSource.match(/(\d{1,2}):(\d{2})\s*[–—~-]\s*(\d{1,2}):(\d{2})/);

  const link = `${SITE}?event=${encodeURIComponent(ev.id)}`;
  const description = [note && `備忘：${note}`, ev.dateText, ev.summary, `GO KIDS HK：${link}`].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GO KIDS HK//Event//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    // Event ids are mostly Chinese, so hash them to get a stable, unique ASCII UID.
    `UID:${crypto.createHash('sha1').update(ev.id).digest('hex').slice(0, 16)}-${day}@gokids-hk.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    ...(m
      ? [`DTSTART:${hkToUtcStamp(day, m[1], m[2])}`, `DTEND:${hkToUtcStamp(day, m[3], m[4])}`]
      : [`DTSTART;VALUE=DATE:${day.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(day, 1).replace(/-/g, '')}`]),
    `SUMMARY:${esc(ev.title)}`,
    `LOCATION:${esc(ev.location || ev.district || '')}`,
    `DESCRIPTION:${esc(description)}`,
    `URL:${link}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].map(fold);

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="gokids-hk.ics"');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(lines.join('\r\n') + '\r\n');
};
