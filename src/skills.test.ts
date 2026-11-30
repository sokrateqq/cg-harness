import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { parseGitHubUrl } from "./skills.ts";
import { cgPluginDir, pluginSkillDirs } from "./sync.ts";

test("parseGitHubUrl", () => {
	assert.deepEqual(parseGitHubUrl("https://github.com/o/r"), {
		cloneUrl: "https://github.com/o/r.git",
		branch: undefined,
		subdir: undefined,
	});
	assert.deepEqual(parseGitHubUrl("github.com/o/r.git/"), {
		cloneUrl: "https://github.com/o/r.git",
		branch: undefined,
		subdir: undefined,
	});
	assert.deepEqual(
		parseGitHubUrl("https://github.com/o/r/tree/main/skills/tdd"),
		{
			cloneUrl: "https://github.com/o/r.git",
			branch: "main",
			subdir: "skills/tdd",
		},
	);
	assert.throws(() => parseGitHubUrl("https://gitlab.com/o/r"));
});

function plugin(manifest: object | undefined, skills: string[]): string {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "cg-test-"));
	if (manifest) {
		fs.mkdirSync(path.join(root, ".claude-plugin"));
		fs.writeFileSync(
			path.join(root, ".claude-plugin", "plugin.json"),
			JSON.stringify(manifest),
		);
	}
	for (const s of skills) {
		fs.mkdirSync(path.join(root, s), { recursive: true });
		fs.writeFileSync(path.join(root, s, "SKILL.md"), "");
	}
	return root;
}

const rel = (root: string, dirs: string[]) =>
	dirs.map((d) => path.relative(root, d).split(path.sep).join("/")).sort();

test("pluginSkillDirs: default ./skills/", () => {
	const root = plugin({}, ["skills/a", "skills/b", "other/c"]);
	assert.deepEqual(rel(root, pluginSkillDirs(root)), ["skills/a", "skills/b"]);
});

test("pluginSkillDirs: string folder", () => {
	const root = plugin({ skills: "./.claude/skills/" }, [
		".claude/skills/a",
		"cli/assets/skills/a",
	]);
	assert.deepEqual(rel(root, pluginSkillDirs(root)), [".claude/skills/a"]);
});

test("pluginSkillDirs: array of nested skills", () => {
	const root = plugin({ skills: ["./skills/eng/tdd", "./skills/prod/grill"] }, [
		"skills/eng/tdd",
		"skills/eng/unlisted",
		"skills/prod/grill",
	]);
	assert.deepEqual(rel(root, pluginSkillDirs(root)), [
		"skills/eng/tdd",
		"skills/prod/grill",
	]);
});

test("pluginSkillDirs: no manifest, no skills", () => {
	assert.deepEqual(pluginSkillDirs(plugin(undefined, [])), []);
});

test("the cg plugin ships its skills for agy", () => {
	const names = pluginSkillDirs(cgPluginDir).map((dir) => path.basename(dir));
	assert.ok(names.includes("go"));
});
