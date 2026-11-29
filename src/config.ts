import fs from "node:fs";
import path from "node:path";
import { cgDir } from "./sync.ts";

export const configFile = path.join(cgDir, "config.json");

// ponytail: gemini slugs are placeholders until `agy models` names the real ones.
export const choices = {
	endMode: ["merge", "pr"],
	fixRounds: [0, 1, 2, 3, 4, 5],
	orchestrator: ["opus", "sonnet"],
	claudeCoder: ["sonnet", "opus", "haiku"],
	geminiCoder: ["neon", "hydrogen"],
	geminiBulk: ["hydrogen", "neon"],
	theme: ["zwilling-verlauf"],
} as const;

export type Config = {
	-readonly [K in keyof typeof choices]: (typeof choices)[K][number];
} & { claudeAgents: number; geminiAgents: number };

const defaults: Config = {
	endMode: "merge",
	fixRounds: 2,
	orchestrator: "opus",
	claudeCoder: "sonnet",
	claudeAgents: 3,
	geminiCoder: "neon",
	geminiBulk: "hydrogen",
	geminiAgents: 2,
	theme: "zwilling-verlauf",
};

export function loadConfig(file = configFile): Config {
	let raw: Record<string, unknown> = {};
	try {
		raw = JSON.parse(fs.readFileSync(file, "utf8"));
	} catch {}
	const config = { ...defaults };
	for (const key of Object.keys(choices) as (keyof typeof choices)[]) {
		if ((choices[key] as readonly unknown[]).includes(raw[key])) {
			Object.assign(config, { [key]: raw[key] });
		}
	}
	for (const key of ["claudeAgents", "geminiAgents"] as const) {
		const agents = raw[key];
		if (typeof agents === "number" && Number.isInteger(agents) && agents >= 1) {
			config[key] = agents;
		}
	}
	return config;
}

export function saveConfig(config: Config, file = configFile): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(config, null, "\t")}\n`);
}
