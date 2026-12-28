# MOON Skills Catalog

Independent Skill Store catalog for **YOUR MOON AI** (Android & Web companion).

Each skill is a short Markdown playbook stored under `skills/<name>.md` with YAML frontmatter (`name` and `description`). The Android app loads `index.json`, lets users install/uninstall/preview/enable skills in **Settings → Skills Store** (or **Menu → Skills Store**), and auto-updates installed skills whenever their `updated` stamp changes.

## Format

```markdown
---
name: my-skill
description: One-line trigger description (<=140 chars)
---
# Skill Title

Step-by-step Hinglish playbook tailored to YOUR MOON AI's real tools.
```

## Rules
- Keep `name` unique, lowercase kebab-case.
- Keep `description` short (one line) because only installed skill names and descriptions are kept in the prompt index.
- Keep full playbooks concise and loaded on demand only when triggered.
- Always respect user consent (never silently send messages, emails, calls, or capture screens).
