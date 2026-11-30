#!/usr/bin/env node
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import { runApp } from "./app.tsx";
import { loadConfig } from "./config.ts";
import { findOnPath } from "./setup.ts";
import { addSkills, removeSkill } from "./skills.ts";
import { cgPluginDir, sync, syncSkills } from "./sync.ts";

const usage = `usage:
  cg
  cg --help
  cg sync-skills
  cg skills add <github-url> [--force]
  cg skills remove <name>`;

async function startClaude(model: string): Promise<number> {
	const bin = findOnPath("claude");
	if (!bin) throw new Error("claude is not on the PATH");
	const args = ["--model", model];
	if (fs.existsSync(cgPluginDir)) args.push("--plugin-dir", cgPluginDir);
	// Ctrl+C belongs to claude now; without this, cg would die and orphan it.
	process.on("SIGINT", () => {});
	// Ink stops listening but never stops reading stdin, so cg would keep
	// swallowing every keypress meant for claude.
	process.stdin.destroy();
	// Node refuses to spawn .cmd/.bat without a shell, and the shell needs quotes.
	const child = /\.(cmd|bat)$/i.test(bin)
		? spawn([bin, ...args].map((s) => `"${s}"`).join(" "), {
				stdio: "inherit",
				shell: true,
			})
		: spawn(bin, args, { stdio: "inherit" });
	const [code] = await once(child, "exit");
	return typeof code === "number" ? code : 1;
}

const args = process.argv.slice(2);
const [command, sub, target] = args.filter((a) => !a.startsWith("--"));

try {
	if (args.includes("--help") || args.includes("-h")) {
		console.log(usage);
	} else if (!command) {
		for (const warning of sync().warnings) console.warn(`! ${warning}`);
		if ((await runApp()) === "start") {
			process.exitCode = await startClaude(loadConfig().orchestrator);
		}
	} else if (command === "sync-skills") {
		syncSkills();
	} else if (command === "skills" && sub === "add" && target) {
		await addSkills(target, args.includes("--force"));
	} else if (command === "skills" && sub === "remove" && target) {
		removeSkill(target);
	} else {
		console.log(usage);
		process.exitCode = 1;
	}
} catch (error) {
	console.error(`! ${error instanceof Error ? error.message : error}`);
	process.exitCode = 1;
}
