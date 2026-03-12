#!/usr/bin/env node
/**
 * perma-cron installer
 * Sets up the directory structure and checks prerequisites.
 */

const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE_DIR   = __dirname;
const JOBS_DIR   = path.join(BASE_DIR, 'jobs');
const LOGS_DIR   = path.join(BASE_DIR, 'logs');
const PLIST_DIR  = path.join(require('os').homedir(), 'Library', 'LaunchAgents');

console.log('\n🔧  perma-cron — Setup');
console.log('─────────────────────────────────────\n');

// 1. Create directories
[JOBS_DIR, LOGS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`  ✓ Created ${path.relative(BASE_DIR, dir)}/`);
  } else {
    console.log(`  ✓ ${path.relative(BASE_DIR, dir)}/ exists`);
  }
});

// 2. Check node path
let nodePath;
try {
  nodePath = execSync('which node', { encoding: 'utf-8' }).trim();
  console.log(`  ✓ Node found: ${nodePath}`);
} catch(e) {
  console.error('  ✗ Node not found in PATH');
  process.exit(1);
}

// 3. Check Claude CLI (optional — needed for jobs that call Claude)
let claudePath = null;
const claudePaths = [
  path.join(require('os').homedir(), '.local', 'bin', 'claude'),
  '/usr/local/bin/claude',
  '/usr/bin/claude',
];
for (const p of claudePaths) {
  if (fs.existsSync(p)) { claudePath = p; break; }
}
if (claudePath) {
  console.log(`  ✓ Claude CLI found: ${claudePath}`);
} else {
  console.log('  ⚠ Claude CLI not found (optional — only needed if jobs use it)');
}

// 4. Check LaunchAgents directory
if (fs.existsSync(PLIST_DIR)) {
  console.log(`  ✓ LaunchAgents dir exists`);
} else {
  fs.mkdirSync(PLIST_DIR, { recursive: true });
  console.log(`  ✓ Created LaunchAgents dir`);
}

// 5. Save config
const config = {
  nodePath,
  claudePath,
  baseDir: BASE_DIR,
  jobsDir: JOBS_DIR,
  logsDir: LOGS_DIR,
  plistDir: PLIST_DIR,
  installedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(BASE_DIR, 'config.json'), JSON.stringify(config, null, 2));
console.log('  ✓ Saved config.json');

// 6. FDA check
console.log('\n─────────────────────────────────────');
console.log('⚠  IMPORTANT: Full Disk Access');
console.log('─────────────────────────────────────');
console.log(`If your jobs need to read/write files in ~/Documents,`);
console.log(`~/Desktop, or ~/Downloads, you need to grant Full Disk`);
console.log(`Access to node:\n`);
console.log(`  1. System Settings → Privacy & Security → Full Disk Access`);
console.log(`  2. Click + → press Cmd+Shift+G → type: ${nodePath}`);
console.log(`  3. Add it and make sure the toggle is ON\n`);
console.log(`This is safe — it just lets launchd-spawned node scripts`);
console.log(`access your user folders. Same trust level as your terminal.\n`);

// 7. Install the /perma-cron skill for Claude Code
const skillSource = path.join(BASE_DIR, 'skill.md');
const homeDir = require('os').homedir();
const skillTargetDir = path.join(homeDir, '.claude', 'commands');
const skillTarget = path.join(skillTargetDir, 'perma-cron.md');

if (fs.existsSync(skillSource)) {
  if (!fs.existsSync(skillTargetDir)) fs.mkdirSync(skillTargetDir, { recursive: true });
  fs.copyFileSync(skillSource, skillTarget);
  console.log('  ✓ Installed /perma-cron skill for Claude Code');
} else {
  console.log('  ⚠ skill.md not found — /perma-cron skill not installed');
}

// 8. Count existing jobs
const existingJobs = fs.existsSync(JOBS_DIR)
  ? fs.readdirSync(JOBS_DIR).filter(f => f.endsWith('.js')).length
  : 0;

console.log('\n─────────────────────────────────────');
console.log('✅  Setup complete!');
console.log('─────────────────────────────────────');
console.log(`    ${existingJobs} job(s) installed.`);
console.log('');
console.log('    Next steps:');
console.log('    1. Open Claude Code');
console.log('    2. Type /perma-cron');
console.log('    3. Tell it what you want to run and how often');
console.log('    4. It handles everything else — creates the job,');
console.log('       schedules it, and tests it automatically.');
console.log('');
console.log('    Or manage jobs manually:');
console.log('    node manage.js list     — see all jobs');
console.log('    node manage.js logs X   — view a job\'s log');
console.log('    node manage.js stop X   — pause a job');
console.log('    node manage.js remove X — delete a job\n');
