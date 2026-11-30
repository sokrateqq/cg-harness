import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = os.homedir();
export const cgDir = path.join(home, ".cg");
export const cgSkillsDir = path.join(cgDir, "skills");
const claudeSkillsDir = path.join(home, ".claude", "skills");
const geminiSkillsDir = path.join(home, ".gemini", "skills");
export const cgPluginDir = path.resolve(import.meta.dirname, "..", "plugin");
const markerFile = ".cg-source";
// agy 1.5.20 has a hard-coded /grill-me that cannot be disabled or shadowed.
// ponytail: fixed map, move to ~/.cg/config.json once someone needs their own.
const agyRenames: Record<string, string> = { "grill-me": "grill-me-matt" };

type InstalledPlugins = {
	plugins: Record<string, { scope?: string; installPath: string }[]>;
};

export function readJson<T>(file: string): T | undefined {
	return fs.existsSync(file)
		? (JSON.parse(fs.readFileSync(file, "utf8")) as T)
		: undefined;
}

function isSkill(dir: string): boolean {
	return fs.existsSync(path.join(dir, "SKILL.md"));
}

// A path is either a skill itself or a folder of skills, one level deep.
export function skillDirs(dir: string): string[] {
	if (isSkill(dir)) return [dir];
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.map((name) => path.join(dir, name))
		.filter(isSkill);
}

export function pluginSkillDirs(installPath: string): string[] {
	const manifest = readJson<{ skills?: string | string[] }>(
		path.join(installPath, ".claude-plugin", "plugin.json"),
	);
	const paths = manifest?.skills ?? "./skills/";
	return (Array.isArray(paths) ? paths : [paths]).flatMap((p) =>
		skillDirs(path.resolve(installPath, p)),
	);
}

function enabledPluginSkillDirs(): string[] {
	const settings = readJson<{ enabledPlugins?: Record<string, boolean> }>(
		path.join(home, ".claude", "settings.json"),
	);
	const installed = readJson<InstalledPlugins>(
		path.join(home, ".claude", "plugins", "installed_plugins.json"),
	);
	return Object.entries(settings?.enabledPlugins ?? {})
		.filter(([, enabled]) => enabled)
		.flatMap(([id]) => {
			const installs = installed?.plugins[id] ?? [];
			const install = installs.find((i) => i.scope === "user") ?? installs[0];
			return install ? pluginSkillDirs(install.installPath) : [];
		});
}

function linksIntoCg(link: string): boolean {
	if (!fs.lstatSync(link).isSymbolicLink()) return false;
	const rel = path.relative(
		cgSkillsDir,
		path.resolve(path.dirname(link), fs.readlinkSync(link)),
	);
	return !rel.startsWith("..") && !path.isAbsolute(rel);
}

function linkCgSkillsIntoClaude(warnings: string[]): void {
	fs.mkdirSync(claudeSkillsDir, { recursive: true });
	for (const name of fs.readdirSync(claudeSkillsDir)) {
		const link = path.join(claudeSkillsDir, name);
		if (linksIntoCg(link) && !fs.existsSync(link)) fs.unlinkSync(link);
	}
	for (const skill of skillDirs(cgSkillsDir)) {
		const link = path.join(claudeSkillsDir, path.basename(skill));
		if (!fs.existsSync(link)) {
			fs.symlinkSync(skill, link, "junction");
		} else if (!linksIntoCg(link)) {
			warnings.push(`${link} already exists and is not managed by cg, skipped`);
		}
	}
}

function linkProjectSkills(warnings: string[]): void {
	const agents = path.resolve(".agents", "skills");
	const claude = path.resolve(".claude", "skills");
	if (!fs.existsSync(agents)) return;
	if (!fs.existsSync(claude)) {
		fs.mkdirSync(path.dirname(claude), { recursive: true });
		fs.symlinkSync(agents, claude, "junction");
	} else if (!fs.lstatSync(claude).isSymbolicLink()) {
		warnings.push(
			".claude/skills is a real folder, project skills in .agents/skills are not linked",
		);
	}
}

function unique(dirs: string[], seen: Set<string>): string[] {
	return dirs.filter((dir) => {
		const name = path.basename(dir);
		if (seen.has(name)) return false;
		seen.add(name);
		return true;
	});
}

// agy ignores junctions and names plugin skills from config entries by their
// full path ("config:..:plugins:...:tdd"), so they get real copies instead.
// The marker holds the source path; plugin versions live in their own folders,
// so an unchanged path means unchanged content.
function copyPluginSkillsForAgy(skills: string[], warnings: string[]): void {
	fs.mkdirSync(geminiSkillsDir, { recursive: true });
	const wanted = new Map(
		skills.map((dir) => {
			const name = path.basename(dir);
			return [agyRenames[name] ?? name, dir];
		}),
	);
	for (const name of fs.readdirSync(geminiSkillsDir)) {
		const marker = path.join(geminiSkillsDir, name, markerFile);
		if (
			fs.existsSync(marker) &&
			fs.readFileSync(marker, "utf8") !== wanted.get(name)
		) {
			fs.rmSync(path.dirname(marker), { recursive: true, force: true });
		}
	}
	for (const [name, source] of wanted) {
		const target = path.join(geminiSkillsDir, name);
		if (!fs.existsSync(target)) {
			fs.cpSync(source, target, { recursive: true, dereference: true });
			fs.writeFileSync(path.join(target, markerFile), source);
			if (name !== path.basename(source)) {
				const skillFile = path.join(target, "SKILL.md");
				fs.writeFileSync(
					skillFile,
					fs
						.readFileSync(skillFile, "utf8")
						.replace(/^name:.*$/m, `name: ${name}`),
				);
			}
		} else if (!fs.existsSync(path.join(target, markerFile))) {
			warnings.push(
				`${target} already exists and is not managed by cg, skipped`,
			);
		}
	}
}

function writeAgySkills(warnings: string[]): number {
	const claudeOwn = skillDirs(claudeSkillsDir).filter((d) => !linksIntoCg(d));
	const seen = new Set<string>();
	const configured = unique([...claudeOwn, ...skillDirs(cgSkillsDir)], seen);
	copyPluginSkillsForAgy(
		unique(
			[...pluginSkillDirs(cgPluginDir), ...enabledPluginSkillDirs()],
			seen,
		),
		warnings,
	);
	const byParent = new Map<string, string[]>();
	for (const dir of configured) {
		const parent = path.dirname(dir);
		byParent.set(parent, [...(byParent.get(parent) ?? []), path.basename(dir)]);
	}
	// agy 1.5.20 on Windows rejects "~/" despite its docs, so paths stay absolute.
	const entries = [...byParent].map(([parent, names]) => ({
		path: parent.split(path.sep).join("/"),
		include_only: names,
	}));
	fs.writeFileSync(
		path.join(cgDir, "skills.json"),
		`${JSON.stringify({ entries }, null, "\t")}\n`,
	);
	return seen.size;
}

export function sync(): { count: number; warnings: string[] } {
	const warnings: string[] = [];
	fs.mkdirSync(cgSkillsDir, { recursive: true });
	linkCgSkillsIntoClaude(warnings);
	linkProjectSkills(warnings);
	return { count: writeAgySkills(warnings), warnings };
}

export function syncSkills(): void {
	const { count, warnings } = sync();
	for (const warning of warnings) console.warn(`! ${warning}`);
	console.log(`synced ${count} skills for claude and agy`);
}
