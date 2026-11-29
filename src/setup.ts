import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cgDir, readJson } from "./sync.ts";

const home = os.homedir();

export function findOnPath(cmd: string): string | undefined {
	const exts =
		process.platform === "win32"
			? (process.env.PATHEXT ?? ".EXE;.CMD").split(";")
			: [""];
	for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
		for (const ext of exts) {
			const file = path.join(dir, cmd + ext);
			if (dir && fs.existsSync(file)) return file;
		}
	}
}

export function toolStatus(): string {
	return ["claude", "agy", "gh", "git"]
		.map((tool) => `${tool} ${findOnPath(tool) ? "✓" : "✗"}`)
		.join("  ");
}

// ponytail: the version the panel was built and tested on, not necessarily the
// first that runs mods. Lower it once an older one is confirmed.
const panelMin = [2, 1, 332];

export function panelWarning(version: string): string | undefined {
	const parts = version
		.match(/(\d+)\.(\d+)\.(\d+)/)
		?.slice(1)
		.map(Number);
	if (!parts) return;
	for (const [i, min] of panelMin.entries()) {
		const part = parts[i] ?? 0;
		if (part > min) return;
		if (part < min) {
			return `claude ${parts.join(".")} cannot run the cg panel (needs ${panelMin.join(".")}), skills and /cg:go still work`;
		}
	}
}

export function claudeVersion(): string {
	const bin = findOnPath("claude");
	if (!bin) return "";
	try {
		return execSync(`"${bin}" --version`, { encoding: "utf8" });
	} catch {
		return "";
	}
}

export type Fix = {
	question: string;
	needed: () => boolean;
	apply: () => void;
};

function read(file: string): string {
	return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

function write(file: string, text: string): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
}

function includeFix(file: string, shown: string, line: string): Fix {
	return {
		question: `add ${line} to ${shown}?`,
		needed: () => !read(file).split(/\r?\n/).includes(line),
		apply: () => {
			const text = read(file);
			write(file, text ? `${line}\n\n${text}` : `${line}\n`);
		},
	};
}

const cgAgents = path.join(cgDir, "AGENTS.md");
const agySkills = path.join(home, ".gemini", "config", "skills.json");
// agy does not expand "~/", so the inherited path has to be absolute.
const cgSkills = path.join(cgDir, "skills.json").split(path.sep).join("/");
type AgySkills = { inherits?: { path: string }[] };

export const fixes: Fix[] = [
	{
		question: "create an empty ~/.cg/AGENTS.md?",
		needed: () => !fs.existsSync(cgAgents),
		apply: () => write(cgAgents, ""),
	},
	includeFix(
		path.join(home, ".claude", "CLAUDE.md"),
		"~/.claude/CLAUDE.md",
		"@~/.cg/AGENTS.md",
	),
	includeFix(
		path.join(home, ".gemini", "AGENTS.md"),
		"~/.gemini/AGENTS.md",
		"@[shared](~/.cg/AGENTS.md)",
	),
	{
		question: `add ${cgSkills} to the inherits in ~/.gemini/config/skills.json?`,
		needed: () =>
			!readJson<AgySkills>(agySkills)?.inherits?.some(
				(entry) => entry.path === cgSkills,
			),
		apply: () => {
			const config = readJson<AgySkills>(agySkills) ?? {};
			config.inherits = [...(config.inherits ?? []), { path: cgSkills }];
			write(agySkills, `${JSON.stringify(config, null, "\t")}\n`);
		},
	},
];
