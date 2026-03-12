---
description: "Create a permanent cron job that runs forever on macOS — survives reboots, runs in the background. Uses launchd under the hood."
---

# /perma-cron — Permanent Cron Job Creator

You create permanent, background cron jobs on macOS using launchd. These jobs run forever (even after reboots) until the user explicitly stops them.

## Step 0 — Find Install and Check Setup

Search for the perma-cron installation:

1. Run: `find ~ -maxdepth 4 -name "config.json" -path "*/perma-cron/*" 2>/dev/null | head -1`
2. If found, read that `config.json` — note `nodePath`, `claudePath`, and `baseDir`
3. If NOT found, tell the user:
   ```
   perma-cron isn't installed yet. Run this:
   git clone https://github.com/tenfoldmarc/perma-cron.git
   cd perma-cron && node install.js
   ```
   Then come back and run /perma-cron again.

Store the `baseDir` from config.json — ALL paths below are relative to it.

## Step 1 — Ask Questions

Ask the user:

1. **"What should this job do?"** — Get a clear description of the task. Examples:
   - "Run my scraper every 3 days"
   - "Check for new emails and post to Slack every hour"
   - "Back up my database every night"

2. **"How often?"** — Get the interval. Accept natural language and convert:
   - "every 5 minutes" → 300 seconds
   - "every hour" → 3600 seconds
   - "every 3 days" → 259200 seconds
   - "every day" → 86400 seconds
   - "twice a day" → 43200 seconds

3. **"What working directory?"** — Where should the job run from? Default to the current working directory if the user doesn't specify.

4. **"Does this job need to call any shell commands or scripts?"** — Understand what commands/scripts need to run so you can write the job logic.

## Step 2 — Create the Job

Generate two files:

### Job Script: `{baseDir}/jobs/<name>.js`

Read the template at `{baseDir}/templates/job.js` first. Then create the job file by replacing the placeholders:
- `{{JOB_NAME}}` — kebab-case name derived from the description (e.g., "scrape-competitors")
- `{{JOB_DESCRIPTION}}` — one-line description
- `{{INTERVAL_HUMAN}}` — human-readable interval (e.g., "3 days")
- `{{CREATED_AT}}` — current ISO date
- `{{JOB_LOGIC}}` — the actual code that does the work

The job template already provides:
- `log(msg)` — logs to `logs/<name>.log` with timestamp
- `run(cmd, args, opts)` — runs a shell command with proper env vars (clears Claude Code session vars so `claude` CLI works)

Write the `{{JOB_LOGIC}}` section using these helpers. Example:

```javascript
// Run a scraper
run('node', ['fetch-data.js', '--skip-transcription'], { cwd: '/path/to/project' });

// Then analyze results
run('node', ['analyze.js'], { cwd: '/path/to/project' });
```

### Plist File: `~/Library/LaunchAgents/com.perma-cron.<name>.plist`

Read the template at `{baseDir}/templates/plist.xml` first. Then create the plist by replacing:
- `{{JOB_NAME}}` — same kebab-case name
- `{{NODE_PATH}}` — from config.json `nodePath`
- `{{JOB_SCRIPT_PATH}}` — full absolute path to the job script you just created
- `{{INTERVAL_SECONDS}}` — interval in seconds
- `{{WORKING_DIR}}` — the working directory the user specified
- `{{LOGS_DIR}}` — `{baseDir}/logs`
- `{{HOME}}` — user's home directory (from $HOME or `os.homedir()`)

## Step 3 — Load and Test

After creating both files:

1. **Load the job:**
   ```bash
   launchctl load -w ~/Library/LaunchAgents/com.perma-cron.<name>.plist
   ```

2. **Verify it loaded:**
   ```bash
   launchctl list com.perma-cron.<name>
   ```

3. **Trigger a test run:**
   ```bash
   launchctl start com.perma-cron.<name>
   ```

4. **Wait 10-15 seconds, then check the log:**
   ```bash
   tail -20 {baseDir}/logs/<name>.log
   ```

5. Also check stderr for errors:
   ```bash
   cat {baseDir}/logs/<name>-stderr.log
   ```

6. Report the result to the user. If it failed, diagnose and fix.

## Step 4 — Confirm

Tell the user:
- The job name
- The schedule (human-readable)
- How to check logs: `node {baseDir}/manage.js logs <name>`
- How to stop it: `node {baseDir}/manage.js stop <name>`
- How to remove it: `node {baseDir}/manage.js remove <name>`
- That it will run automatically in the background, even after reboots

## Naming Convention

- Use kebab-case: `scrape-competitors`, `weekly-backup`, `slack-digest`
- Keep it short but descriptive
- Prefix with the project name if relevant: `content-coach-pipeline`, `ghl-sync`

## Important Notes

- Always clear Claude Code env vars in the job (the template does this automatically via the `run()` helper)
- Always use full absolute paths — launchd doesn't have your shell's PATH
- The `nodePath` from config.json is the canonical node path — use it in the plist
- Jobs log to `{baseDir}/logs/<name>.log` — this is the primary debugging tool
- If a job needs `.env` vars, load them with `require('dotenv').config({ path: '/absolute/path/.env' })` at the top of the job script
- If the job accesses ~/Documents, ~/Desktop, or ~/Downloads, remind the user they need Full Disk Access for node (the install.js script explains how)
