#!/usr/bin/env bash
# Refreshes the vendored skills in plugin/skills from their upstream repos.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

vendor() { # <repo> <path in repo> <skill name>
	[ -d "$tmp/$1" ] || git clone --quiet --depth 1 "https://github.com/$1" "$tmp/$1"
	rm -rf "plugin/skills/$3"
	cp -r "$tmp/$1/$2" "plugin/skills/$3"
	cp "$tmp/$1/LICENSE" "plugin/skills/$3/LICENSE"
}

vendor mattpocock/skills skills/productivity/grilling grilling
vendor addyosmani/agent-skills skills/spec-driven-development spec-driven-development
vendor addyosmani/agent-skills skills/planning-and-task-breakdown planning-and-task-breakdown
