# perma-cron

Permanent cron jobs for Claude Code on macOS via launchd.

## How it works
- `install.js` — detects node/claude paths, creates directories, saves `config.json`
- `manage.js` — CLI to list, test, stop, start, remove jobs
- `templates/job.js` — job script template with logging and env var clearing
- `templates/plist.xml` — launchd plist template
- `jobs/` — where user job scripts live (gitignored)
- `logs/` — where job logs live (gitignored)

## Creating a new job
Use the `/perma-cron` skill in Claude Code. It reads `config.json` for system paths, creates the job script + plist, loads it via launchctl, and tests it.

## Key gotchas
- launchd runs with minimal env — always use absolute paths
- Jobs that access `~/Documents` need Full Disk Access granted to the node binary
- Claude CLI can't run nested inside Claude Code — the job template clears `CLAUDE_CODE_ENTRYPOINT` and `CLAUDE_CODE_SESSION_ID` env vars so the Claude CLI works when spawned by launchd
- The `run()` helper in the job template handles all of this automatically
