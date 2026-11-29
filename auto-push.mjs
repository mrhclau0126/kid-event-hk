#!/usr/bin/env node
/**
 * Daily Auto-Push pipeline for Kid Event HK:
 * 1. Scans all Markdown (.md) files in this Dropbox folder -> events-data.js & events-data.json
 * 2. Uploads parsed dataset to Supabase (public.kid_events_dataset)
 * 3. Commits & pushes to GitHub (origin main) if changes exist
 * 4. Deploys to Vercel production if GitHub push isn't connected yet or --vercel is set
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Own project, separate from the company HKM-ENGINEERING database.
const SUPABASE_REF = 'kzffxoaqjexgelhhhmyq';
const LOG_PATH = path.join(__dirname, 'auto-push.log');
const args = new Set(process.argv.slice(2));

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_PATH, line + '\n', 'utf8');
  } catch (_) {}
}

function runCmd(cmd, opts = {}) {
  return execSync(cmd, {
    cwd: __dirname,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts
  });
}

function uploadToSupabase(merged, datasetHash = '') {
  const tag = `kidevt_${Date.now()}`;
  const metaJson = JSON.stringify(merged.meta || {});
  const eventsJson = JSON.stringify(merged.events || []);
  const filesJson = JSON.stringify((merged.meta && merged.meta.files) || []);
  const winStart = (merged.meta && merged.meta.windowStart) || '';
  const winEnd = (merged.meta && merged.meta.windowEnd) || '';
  const updatedNote = (merged.meta && merged.meta.updated) || '';
  const sql = `
insert into public.kid_events_dataset (id, meta, events, synced_at, updated_by)
values (
  'main',
  $${tag}$${metaJson}$${tag}$::jsonb,
  $${tag}$${eventsJson}$${tag}$::jsonb,
  now(),
  'auto-push'
)
on conflict (id) do update set
  meta = excluded.meta,
  events = excluded.events,
  synced_at = excluded.synced_at,
  updated_by = excluded.updated_by;

insert into public.kid_import_history (
  synced_at, updated_by, total_events, window_start, window_end, source_files, updated_note, dataset_hash
) values (
  now(),
  'auto-push',
  ${(merged.events || []).length},
  $${tag}$${winStart}$${tag}$,
  $${tag}$${winEnd}$${tag}$,
  $${tag}$${filesJson}$${tag}$::jsonb,
  $${tag}$${updatedNote}$${tag}$,
  $${tag}$${datasetHash}$${tag}$
);
`;
  const tmpSql = path.join(__dirname, `.tmp-sync-${Date.now()}.sql`);
  fs.writeFileSync(tmpSql, sql, 'utf8');
  try {
    runCmd(`cmd /c "npx --yes supabase --yes db query --remote=${SUPABASE_REF} -f "${tmpSql}""`);
    log(`Supabase synced (${merged.events.length} events).`);
  } finally {
    try {
      fs.unlinkSync(tmpSql);
    } catch (_) {}
  }
}

function gitCommitAndPush() {
  if (!fs.existsSync(path.join(__dirname, '.git'))) {
    log('Git repo not initialized, skipping git push.');
    return false;
  }

  runCmd('git add -A');
  const status = runCmd('git status --porcelain').trim();
  if (!status) {
    log('No file changes detected for git commit.');
  } else {
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    execFileSync('git', ['commit', '-m', `chore: daily kid events sync ${stamp}`], {
      cwd: __dirname,
      stdio: 'pipe'
    });
    log(`Committed changes: ${stamp}`);
  }

  try {
    const remotes = runCmd('git remote').trim();
    if (!remotes.includes('origin')) {
      log('No git origin remote configured yet.');
      return false;
    }
    runCmd('git push -u origin main');
    log('Pushed to GitHub origin/main.');
    return true;
  } catch (err) {
    log(`Git push skipped/failed (verify GitHub repo exists): ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    return false;
  }
}

function deployVercel() {
  try {
    const out = runCmd('cmd /c "npx --yes vercel deploy --prod --yes --project kid-event-hk"');
    const urlMatch = out.match(/https:\/\/[^\s]+vercel\.app/);
    log(`Vercel deployed${urlMatch ? ': ' + urlMatch[0] : '.'}`);
    return true;
  } catch (err) {
    const lines = (err.stderr || err.message || '').trim().split(/\r?\n/);
    log(`Vercel deploy failed: ${lines.find((line) => /error:/i.test(line)) || lines[0]}`);
    return false;
  }
}

function main() {
  log('--- Auto-push started ---');
  const prevEventsKey = (() => {
    try {
      return JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, 'events-data.json'), 'utf8')).events || []);
    } catch {
      return '';
    }
  })();

  // 1. Parse all markdown files + refresh compact index (已知活動索引.txt)
  const syncOut = execFileSync(process.execPath, [path.join(__dirname, 'sync-events.mjs')], {
    cwd: __dirname,
    encoding: 'utf8'
  });
  log(syncOut.trim());

  // 1b. Fetch official web og:images for any newly added events
  if (fs.existsSync(path.join(__dirname, 'fetch-images.mjs'))) {
    try {
      const imgOut = execFileSync(process.execPath, [path.join(__dirname, 'fetch-images.mjs')], {
        cwd: __dirname,
        encoding: 'utf8'
      });
      log(imgOut.trim());
    } catch (err) {
      log(`Web photo step skipped: ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    }
  }

  // 1c. Save cover images from organizers' own Facebook / Instagram posts for new events
  if (fs.existsSync(path.join(__dirname, 'fetch-social-images.mjs'))) {
    try {
      const socialOut = execFileSync(process.execPath, [path.join(__dirname, 'fetch-social-images.mjs')], {
        cwd: __dirname,
        encoding: 'utf8'
      });
      const summary = socialOut.trim().split('\n').pop();
      log(summary);
    } catch (err) {
      log(`Social photo step skipped: ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    }
  }

  // 1c-2. Add the other slides of organizers' IG carousel posts as event-page gallery photos
  if (fs.existsSync(path.join(__dirname, 'fetch-gallery.mjs'))) {
    try {
      const galleryOut = execFileSync(process.execPath, [path.join(__dirname, 'fetch-gallery.mjs')], {
        cwd: __dirname,
        encoding: 'utf8'
      });
      log(galleryOut.trim().split('\n').pop());
    } catch (err) {
      log(`Gallery step skipped: ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    }
  }

  // Re-sync events-data.js/json after photo enrichment
  execFileSync(process.execPath, [path.join(__dirname, 'sync-events.mjs')], { cwd: __dirname, encoding: 'utf8' });

  // 1d. Run 0-token official website monitor -> writes 待查新變動.md
  if (fs.existsSync(path.join(__dirname, 'check-official-sites.mjs')) && !args.has('--no-monitor')) {
    try {
      const monOut = execFileSync(process.execPath, [path.join(__dirname, 'check-official-sites.mjs')], {
        cwd: __dirname,
        encoding: 'utf8'
      });
      log(monOut.trim());
    } catch (err) {
      log(`Official monitor skipped: ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    }
  }

  const merged = JSON.parse(fs.readFileSync(path.join(__dirname, 'events-data.json'), 'utf8'));
  const eventsChanged = prevEventsKey !== JSON.stringify(merged.events || []);

  // 2. Push the dataset to Supabase when it differs from the last successful upload (or --force).
  //    Comparing with events-data.json before this run is not enough: an earlier manual
  //    sync-events run already rewrites that file, which used to hide real changes.
  let syncedSupabase = true;
  const supabaseHashPath = path.join(__dirname, '.last-supabase-hash');
  // syncedAt changes on every run, so leave it out of the comparison.
  const datasetHash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ meta: { ...merged.meta, syncedAt: undefined }, events: merged.events }))
    .digest('hex');
  let lastUploadedHash = '';
  try {
    lastUploadedHash = fs.readFileSync(supabaseHashPath, 'utf8').trim();
  } catch {}
  const supabaseStale = datasetHash !== lastUploadedHash;
  if (!args.has('--no-supabase') && (supabaseStale || args.has('--force'))) {
    try {
      uploadToSupabase(merged, datasetHash);
      fs.writeFileSync(supabaseHashPath, datasetHash + '\n');
    } catch (err) {
      syncedSupabase = false;
      log(`Supabase upload error: ${(err.stderr || err.message || '').trim().split('\n')[0]}`);
    }
  } else if (!supabaseStale) {
    log('Supabase already has this dataset, skipped upload.');
  }

  // English copies of new or changed events (uses the local claude CLI; the site falls back to Chinese if this fails).
  try {
    const out = execFileSync(process.execPath, [path.join(__dirname, 'translate-events.mjs')], { cwd: __dirname, encoding: 'utf8', timeout: 30 * 60 * 1000 });
    log(out.trim().split(/\r?\n/).pop());
  } catch (err) {
    log(`English translation skipped: ${(err.message || '').split(/\r?\n/)[0]}`);
  }

  // Stamp a build id so open tabs / the installed app reload into the new version.
  log(execFileSync(process.execPath, [path.join(__dirname, 'stamp-build.mjs')], { cwd: __dirname, encoding: 'utf8' }).trim());

  // 3. Git commit & push to GitHub (skips if working tree unchanged)
  const pushedGit = !args.has('--no-git') ? gitCommitAndPush() : false;

  // 4. Deploy to Vercel only when explicitly requested or when GitHub push wasn't available
  const shouldDeploy = args.has('--vercel') || (!pushedGit && !args.has('--no-vercel') && eventsChanged);
  const deployedVercel = !shouldDeploy || deployVercel();

  log('--- Auto-push finished ---');
  if (!syncedSupabase || !deployedVercel) process.exitCode = 1;
}

main();
