---
name: react-doctor
description: Use when finishing a feature, fixing a bug, before committing React code, or when the user asks to run React Doctor or to scan, triage, or clean up React diagnostics. Covers lint, accessibility, bundle size, architecture. Includes a regression check and a full local-triage workflow.
version: "1.2.0"
---

# React Doctor

Scans React codebases for security, performance, correctness, and architecture issues. Outputs a 0–100 health score.

Run `bunx react-doctor` from the repository root: it resolves the version the workspace catalog pins, so every command and the playbook below use the same scanner.

## After making React code changes:

Run `bunx react-doctor --verbose --scope changed` and check the score did not regress.

If the score dropped, fix the regressions before committing.

## For general cleanup or code improvement:

Run `bunx react-doctor --verbose` (the default `--scope full`) to scan the full codebase. Fix issues by severity — errors first, then warnings.

## For a focused UI design audit:

Run `bunx react-doctor design --verbose`. This selects only design-tagged UI composition, typography, interaction, accessibility, and motion rules, including focused rules that remain opt-in during a general health scan.

## Full local triage workflow

When the user asks to run React Doctor or for a full triage / cleanup pass (not just a regression check), read [references/triage-playbook.md](references/triage-playbook.md) and follow it: a scan → filter → triage → fix → validate loop that edits the working tree directly (never commits, never opens PRs). Rule guidance comes from the pinned scanner's `rules explain` and `why`.

## Configuring or explaining rules

When the user wants to understand a rule, disagrees with one, or wants to disable / tune which rules run (not fix code), read [references/explain.md](references/explain.md) and follow it. Start with `bunx react-doctor rules explain <rule>`, then apply the narrowest control via `bunx react-doctor rules disable|set|category|ignore-tag …`, which edits your `doctor.config.*` (or `package.json#reactDoctor`).

## Command

```bash
bunx react-doctor --verbose --scope changed
```

| Flag              | Purpose                                                          |
| ----------------- | ---------------------------------------------------------------- |
| `.`               | Scan current directory                                           |
| `--verbose`       | Show affected files and line numbers per rule                    |
| `--scope changed` | Only report issues introduced vs the base branch (default: full) |
| `--scope lines`   | Only report issues on the changed lines                          |
| `--score`         | Output only the numeric score                                    |
| `design`          | Run only the focused UI design diagnostics                       |
