#!/usr/bin/env node
/**
 * perma-cron — Job Manager
 *
 * Usage:
 *   node manage.js list              List all jobs and their status
 *   node manage.js test <name>       Trigger a job immediately
 *   node manage.js stop <name>       Unload a job (stops it from running)
 *   node manage.js start <name>      Load a job (re-enables it)
 *   node manage.js remove <name>     Unload + delete job files
 *   node manage.js logs <name>       Show last 50 lines of a job's log
 *   node manage.js create            Interactive job creation
 */

const fs   = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

const BASE_DIR  = __dirname;
const JOBS_DIR  = path.join(BASE_DIR, 'jobs');
const LOGS_DIR  = path.join(BASE_DIR, 'logs');
const PLIST_DIR = path.join(require('os').homedir(), 'Library', 'LaunchAgents');

const [,, command, jobName] = process.argv;

function getPlistLabel(name) { return `com.perma-cron.${name}`; }
function getPlistPath(name) { return path.join(PLIST_DIR, `${getPlistLabel(name)}.plist`); }
function getJobPath(name)   { return path.join(JOBS_DIR, `${name}.js`); }
function getLogPath(name)   { return path.join(LOGS_DIR, `${name}.log`); }

function getJobStatus(name) {
  try {
    const result = execSync(`launchctl list ${getPlistLabel(name)} 2>&1`, { encoding: 'utf-8' });
    if (result.includes('LastExitStatus')) {
      const exitMatch = result.match(/"LastExitStatus"\s*=\s*(\d+)/);
      return { loaded: true, lastExit: exitMatch ? parseInt(exitMatch[1]) : null };
    }
    return { loaded: true, lastExit: null };
  } catch(e) {
    return { loaded: false, lastExit: null };
  }
}

function getJobInterval(name) {
  const plist = getPlistPath(name);
  if (!fs.existsSync(plist)) return null;
  const content = fs.readFileSync(plist, 'utf-8');
  const match = content.match(/<key>StartInterval<\/key>\s*<integer>(\d+)<\/integer>/);
  if (match) {
    const secs = parseInt(match[1]);
    if (secs < 3600) return `${Math.round(secs / 60)}m`;
    if (secs < 86400) return `${Math.round(secs / 3600)}h`;
    return `${Math.round(secs / 86400)}d`;
  }
  return 'calendar';
}

function listJobs() {
  if (!fs.existsSync(JOBS_DIR)) {
    console.log('\nNo jobs directory found. Run: node install.js\n');
    return;
  }

  const jobs = fs.readdirSync(JOBS_DIR).filter(f => f.endsWith('.js'));
  if (!jobs.length) {
    console.log('\nNo jobs found. Use /perma-cron in Claude Code to create one.\n');
    return;
  }

  console.log('\n📋  perma-cron Jobs');
  console.log('─'.repeat(70));
  console.log(
    'Name'.padEnd(25) +
    'Interval'.padEnd(12) +
    'Status'.padEnd(12) +
    'Last Exit'.padEnd(12) +
    'Has Log'
  );
  console.log('─'.repeat(70));

  jobs.forEach(f => {
    const name     = f.replace('.js', '');
    const status   = getJobStatus(name);
    const interval = getJobInterval(name) || '?';
    const hasLog   = fs.existsSync(getLogPath(name)) ? '✓' : '—';
    const exitStr  = status.lastExit !== null ? String(status.lastExit) : '—';
    const statusStr = status.loaded ? '✓ loaded' : '✗ stopped';

    console.log(
      name.padEnd(25) +
      interval.padEnd(12) +
      statusStr.padEnd(12) +
      exitStr.padEnd(12) +
      hasLog
    );
  });
  console.log('');
}

function testJob(name) {
  if (!name) { console.log('Usage: node manage.js test <name>'); return; }
  const label = getPlistLabel(name);
  const status = getJobStatus(name);
  if (!status.loaded) {
    console.log(`Job "${name}" is not loaded. Run: node manage.js start ${name}`);
    return;
  }
  console.log(`Triggering ${name}...`);
  execSync(`launchctl start ${label}`);
  console.log(`Started. Check logs: node manage.js logs ${name}`);
}

function stopJob(name) {
  if (!name) { console.log('Usage: node manage.js stop <name>'); return; }
  const plist = getPlistPath(name);
  if (!fs.existsSync(plist)) {
    console.log(`No plist found for "${name}".`);
    return;
  }
  try {
    execSync(`launchctl unload "${plist}" 2>/dev/null`);
    console.log(`✓ Stopped "${name}".`);
  } catch(e) {
    console.log(`Already stopped or not found.`);
  }
}

function startJob(name) {
  if (!name) { console.log('Usage: node manage.js start <name>'); return; }
  const plist = getPlistPath(name);
  if (!fs.existsSync(plist)) {
    console.log(`No plist found for "${name}". Create it first with /perma-cron.`);
    return;
  }
  try {
    execSync(`launchctl load -w "${plist}"`);
    console.log(`✓ Started "${name}".`);
  } catch(e) {
    console.log(`Failed to load: ${e.message}`);
  }
}

function removeJob(name) {
  if (!name) { console.log('Usage: node manage.js remove <name>'); return; }

  // Unload first
  stopJob(name);

  // Delete files
  const files = [getPlistPath(name), getJobPath(name), getLogPath(name)];
  files.forEach(f => {
    if (fs.existsSync(f)) {
      fs.unlinkSync(f);
      console.log(`  Deleted ${path.basename(f)}`);
    }
  });

  // Also clean launchd stdout/stderr logs if they exist
  const stdoutLog = path.join(LOGS_DIR, `${name}-stdout.log`);
  const stderrLog = path.join(LOGS_DIR, `${name}-stderr.log`);
  [stdoutLog, stderrLog].forEach(f => {
    if (fs.existsSync(f)) { fs.unlinkSync(f); }
  });

  console.log(`✓ Removed "${name}" completely.`);
}

function showLogs(name) {
  if (!name) { console.log('Usage: node manage.js logs <name>'); return; }
  const logFile = getLogPath(name);
  if (!fs.existsSync(logFile)) {
    console.log(`No log found for "${name}".`);
    return;
  }
  const content = fs.readFileSync(logFile, 'utf-8');
  const lines = content.split('\n');
  const last50 = lines.slice(-50).join('\n');
  console.log(`\n📋  Last 50 lines of ${name}.log:\n`);
  console.log(last50);
}

// ─── Route Command ───────────────────────────────────────────
switch (command) {
  case 'list':   listJobs(); break;
  case 'test':   testJob(jobName); break;
  case 'stop':   stopJob(jobName); break;
  case 'start':  startJob(jobName); break;
  case 'remove': removeJob(jobName); break;
  case 'logs':   showLogs(jobName); break;
  default:
    console.log(`
perma-cron — Permanent Cron Jobs for Claude Code

Commands:
  list              List all jobs and their status
  test <name>       Trigger a job immediately
  stop <name>       Unload a job (pauses it)
  start <name>      Load a job (resumes it)
  remove <name>     Delete a job completely
  logs <name>       Show last 50 lines of a job's log

Use /perma-cron in Claude Code to create a new job.
`);
}
