#!/usr/bin/env node
import { addSkills, removeSkill } from "./skills.ts";
import { syncSkills } from "./sync.ts";

const usage = `usage:
  cg sync-skills
  cg skills add <github-url> [--force]
  cg skills remove <name>`;

const args = process.argv.slice(2);
const [command, sub, target] = args.filter((a) => !a.startsWith("--"));

try {
	if (command === "sync-skills") {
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
