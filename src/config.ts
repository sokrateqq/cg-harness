import fs from "node:fs";
import path from "node:path";
import { cgDir } from "./sync.ts";

export const configFile = path.join(cgDir, "config.json");

// Google models from `agy models`, without the `gemini-pro-orchestrator*` agents.
const geminiModels = [
	"gemini-4-neon-low",
	"gemini-4-neon-medium",
	"gemini-4-neon-high",
	"gemini-4-neon-xhigh",
	"gemini-4-carbon-low",
	"gemini-4-carbon-medium",
	"gemini-4-carbon-high",
	"gemini-4-argon-low",
	"gemini-4-argon-medium",
	"gemini-4-argon-high",
	"gemini-4-hydrogen-low",
	"gemini-4-hydrogen-medium",
	"gemini-4-hydrogen-high",
	"gemini-4-hydrogen-xhigh",
	"gemini-3.8-flash-low",
	"gemini-3.8-flash-medium",
	"gemini-3.8-flash-high",
] as const;

export const agentFields = [
	"claudeAgents",
	"geminiCoderAgents",
	"geminiBulkAgents",
] as const;

export const choices = {
	endMode: ["merge", "pr"],
	review: ["package", "auto", "end"],
	fixRounds: [0, 1, 2, 3, 4, 5],
	orchestrator: ["opus", "sonnet"],
	claudeCoder: ["sonnet", "opus", "haiku"],
	geminiCoder: geminiModels,
	geminiBulk: geminiModels,
} as const;

export type Config = {
	-readonly [K in keyof typeof choices]: (typeof choices)[K][number];
} & Record<(typeof agentFields)[number], number>;

const defaults: Config = {
	endMode: "merge",
	review: "auto",
	fixRounds: 2,
	orchestrator: "opus",
	claudeCoder: "sonnet",
	claudeAgents: 3,
	geminiCoder: "gemini-4-neon-high",
	geminiCoderAgents: 2,
	geminiBulk: "gemini-4-hydrogen-medium",
	geminiBulkAgents: 2,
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
	for (const key of agentFields) {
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
