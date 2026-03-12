#!/usr/bin/env node
/**
 * perma-cron job: {{JOB_NAME}}
 * {{JOB_DESCRIPTION}}
 *
 * Schedule: every {{INTERVAL_HUMAN}}
 * Created: {{CREATED_AT}}
 *
 * Manage: node manage.js list | test | stop | remove
 */

const fs   = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const LOGS_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOGS_DIR, '{{JOB_NAME}}.log');

if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

function run(cmd, args = [], opts = {}) {
  log(`Running: ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, {
    timeout: opts.timeout || 600000,
    encoding: 'utf-8',
    cwd: opts.cwd || __dirname,
    env: {
      ...process.env,
      CLAUDE_CODE_ENTRYPOINT: '',
      CLAUDE_CODE_SESSION_ID: '',
    },
  });
  if (result.stdout) {
    fs.appendFileSync(LOG_FILE, result.stdout);
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    fs.appendFileSync(LOG_FILE, result.stderr);
    process.stderr.write(result.stderr);
  }
  if (result.status !== 0) {
    log(`ERROR: exited with code ${result.status}`);
    return false;
  }
  return true;
}

// ─── Your Job Logic ──────────────────────────────────────────
log('========== Job started ==========');

{{JOB_LOGIC}}

log('========== Job complete ==========\n');
