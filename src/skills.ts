import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface, type Interface } from "node:readline";
import { cgSkillsDir, syncSkills } from "./sync.ts";

type Source = { cloneUrl: string; branch?: string; subdir?: string };

// ponytail: assumes a branch name without "/" in tree URLs; branches like
// "feat/x" need the GitHub API or a ref lookup to split correctly.
export function parseGitHubUrl(url: string): Source {
	const match = url.match(
		/^(?:https?:\/\/)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([^/]+)(?:\/(.+?))?)?\/?$/,
	);
	if (!match) throw new Error(`not a GitHub repo or folder URL: ${url}`);
	const [, owner, repo, branch, subdir] = match;
	return {
		cloneUrl: `https://github.com/${owner}/${repo}.git`,
		branch,
		subdir,
	};
}

function frontmatter(skillDir: string, key: string): string | undefined {
	const text = fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8");
	const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
	// Captures the value plus indented continuation lines (YAML ">" / "|" blocks).
	const match = head.match(
		new RegExp(`^${key}:(.*(?:\\r?\\n[ \\t]+.*)*)`, "m"),
	);
	const value = match?.[1]
		?.replace(/^\s*[>|][-+]?/, "")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^["']|["']$/g, "");
	return value || undefined;
}

function findSkills(root: string): string[] {
	return fs
		.readdirSync(root, { recursive: true, encoding: "utf8" })
		.filter((f) => path.basename(f) === "SKILL.md")
		.filter((f) => !f.split(path.sep).some((part) => part === ".git"))
		.map((f) => path.join(root, path.dirname(f)));
}

const scriptExt = /\.(sh|bash|ps1|psm1|bat|cmd|py|js|mjs|cjs|ts|rb|pl|exe)$/i;

function describe(skillDir: string, name: string): void {
	console.log(`\n${name}`);
	console.log(
		`  ${frontmatter(skillDir, "description") ?? "(no description)"}`,
	);
	const files = fs
		.readdirSync(skillDir, { recursive: true, encoding: "utf8" })
		.filter((f) => fs.statSync(path.join(skillDir, f)).isFile());
	for (const f of files) {
		console.log(
			scriptExt.test(f) ? `  \x1b[33m! ${f}  (script)\x1b[0m` : `    ${f}`,
		);
	}
}

function pick(answer: string, count: number): number[] {
	if (answer.trim() === "all") return [...Array(count).keys()];
	return answer
		.split(",")
		.map((s) => Number(s.trim()) - 1)
		.filter((i) => Number.isInteger(i) && i >= 0 && i < count);
}

function assertSafeName(name: string): void {
	if (!/^[\w.-]+$/.test(name) || name === "." || name === "..") {
		throw new Error(`unsafe skill name: ${name}`);
	}
}

export async function addSkills(url: string, force: boolean): Promise<void> {
	const source = parseGitHubUrl(url);
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cg-skill-"));
	let rl: Interface | undefined;
	try {
		const branchArgs = source.branch ? ["--branch", source.branch] : [];
		execFileSync(
			"git",
			["clone", "--depth", "1", ...branchArgs, source.cloneUrl, tmp],
			{ stdio: "inherit" },
		);
		// Created after the clone so git can still prompt for credentials on stdin.
		rl = createInterface({ input: stdin });
		const lines = rl[Symbol.asyncIterator]();
		const ask = async (question: string): Promise<string> => {
			stdout.write(question);
			return ((await lines.next()).value ?? "").trim();
		};
		const found = findSkills(path.join(tmp, source.subdir ?? ""));
		if (found.length === 0) throw new Error("no SKILL.md found");

		let chosen = found;
		if (found.length > 1) {
			found.forEach((dir, i) => {
				console.log(
					`${i + 1}) ${frontmatter(dir, "name") ?? path.basename(dir)}  ${path.relative(tmp, dir)}`,
				);
			});
			const answer = await ask("install which? (e.g. 1,3 or all) ");
			chosen = pick(answer, found.length).map((i) => found[i] as string);
		}

		for (const dir of chosen) {
			const name = frontmatter(dir, "name") ?? path.basename(dir);
			assertSafeName(name);
			const target = path.join(cgSkillsDir, name);
			if (fs.existsSync(target) && !force) {
				console.error(`! ${name} is already installed, use --force to replace`);
				continue;
			}
			describe(dir, name);
			if ((await ask("install? (y/n) ")) !== "y") continue;
			fs.rmSync(target, { recursive: true, force: true });
			fs.cpSync(dir, target, {
				recursive: true,
				filter: (src) => path.basename(src) !== ".git",
			});
			console.log(`installed ${name}`);
		}
	} finally {
		rl?.close();
		fs.rmSync(tmp, { recursive: true, force: true });
	}
	syncSkills();
}

export function removeSkill(name: string): void {
	assertSafeName(name);
	const target = path.join(cgSkillsDir, name);
	if (!fs.existsSync(target)) throw new Error(`${name} is not installed`);
	fs.rmSync(target, { recursive: true, force: true });
	console.log(`removed ${name}`);
	syncSkills();
}
