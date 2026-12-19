# CLAUDE.md — Gourmet Pizza AI

All shared project rules live in AGENTS.md so Claude Code and Codex follow the same instructions:

@AGENTS.md

## Claude-specific notes

- Claude's main role on this project is **architecture, planning, documentation, data modeling, and review**. Codex does most implementation. When asked to review Codex's work, check it against `IMPLEMENTATION_PLAN.md` acceptance criteria and the rules in `AGENTS.md` §2.
- When restaurant data is supplied (menus, photos, PDFs, manuals), put the raw file in `data/sources/`, extract into `data/restaurant/*.json` with the correct `status` and `source` on every record, and list anything unclear in `docs/VERIFICATION_CHECKLIST.md`. Never mark data `verified` unless the owner says the manager confirmed it.
- Prompt changes go in `agent/VOICE_AGENT_PROMPT.md` first; remind the owner to run `npm run setup:agent -- --apply` (it syncs the prompt, first message and tools to ElevenLabs).
