# perma-cron

Permanent cron jobs for Claude Code on macOS.

Claude Code has built-in cron (`CronCreate`), but it's session-only — it dies when you close Claude Code and auto-expires after 3 days. **perma-cron** creates real, persistent scheduled jobs using macOS launchd that survive reboots and run in the background forever.

## Install

```bash
# Clone the repo
git clone https://github.com/tenfoldmarc/perma-cron.git
cd perma-cron

# Run the installer
node install.js
```

The installer will:
1. Create the `jobs/` and `logs/` directories
2. Find your `node` and `claude` CLI paths
3. Save a `config.json` with your system info
4. Tell you if you need to grant Full Disk Access (only if your jobs touch `~/Documents`, `~/Desktop`, or `~/Downloads`)

## Grant Full Disk Access (one-time, if needed)

If your jobs read/write files in protected folders (`~/Documents`, `~/Desktop`, `~/Downloads`), you need to do this once:

1. **System Settings → Privacy & Security → Full Disk Access**
2. Click the **+** button
3. Press **Cmd+Shift+G** and type the path to node (the installer tells you the exact path — usually `/usr/local/bin/node` or `/opt/homebrew/bin/node`)
4. Add it and make sure the toggle is **ON**

**Is this safe?** Yes. It just lets background node scripts access your user folders — same trust level as your terminal app, which already has this permission. Node doesn't do anything on its own; it only runs scripts you tell it to.

## Create a job

In Claude Code, use the skill:

```
/perma-cron
```

It will ask you:
1. What the job should do
2. How often it should run
3. What working directory to use

Then it creates the job script, the launchd plist, loads it, and tests it.

## Manage jobs

```bash
# List all jobs and their status
node manage.js list

# Trigger a job right now (for testing)
node manage.js test my-job

# View logs
node manage.js logs my-job

# Pause a job
node manage.js stop my-job

# Resume a job
node manage.js start my-job

# Delete a job completely
node manage.js remove my-job
```

## How it works

Each job is two files:

1. **`jobs/<name>.js`** — A Node.js script that does the actual work. It logs to `logs/<name>.log` and clears Claude Code env vars so the `claude` CLI works properly.

2. **`~/Library/LaunchAgents/com.perma-cron.<name>.plist`** — A macOS launchd config that tells the system when to run the script. launchd is macOS's built-in task scheduler — it handles retries, logging, and runs jobs even after reboots.

## FAQ

**Q: Do jobs run when my laptop is closed/sleeping?**
A: No. launchd waits until your Mac is awake. If a job was scheduled while sleeping, it runs when you wake up.

**Q: Do jobs survive reboots?**
A: Yes. That's the whole point — launchd re-loads them automatically on login.

**Q: Can jobs call the Claude CLI?**
A: Yes. The job template clears `CLAUDE_CODE_ENTRYPOINT` so Claude CLI doesn't think it's nested inside another session. Just use `run()` with the claude path from your config.

**Q: How do I change the schedule?**
A: Edit the `StartInterval` in the plist file (`~/Library/LaunchAgents/com.perma-cron.<name>.plist`), then run `node manage.js stop <name> && node manage.js start <name>` to reload it.

**Q: What's the minimum interval?**
A: launchd supports any interval in seconds. 60 seconds (1 minute) is practical minimum. Don't go lower — launchd may throttle you.
