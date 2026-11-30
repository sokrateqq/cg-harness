import fs from "node:fs";
import os from "node:os";
import { Box, render, Text, useApp, useInput } from "ink";
import { useEffect, useState } from "react";
import {
	agentFields,
	type Config,
	choices,
	loadConfig,
	saveConfig,
} from "./config.ts";
import {
	claudeVersion,
	type Fix,
	fixes,
	panelWarning,
	toolStatus,
} from "./setup.ts";
import { sync } from "./sync.ts";

const color = {
	orange: "#D97757",
	fg: "#D6D6D6",
	dim: "#7A7A7A",
	faint: "#4A4A4A",
	ghost: "#363636",
	ink: "#0C0C0C",
};
const gradient = [
	"#D97757",
	"#D27263",
	"#CC6D6F",
	"#C5697B",
	"#B66B8F",
	"#A471A7",
	"#9176BE",
	"#7E7DD0",
	"#6C85D7",
	"#598EDD",
	"#4796E4",
];
const wordmark = ["▄▀▀▀▀ ▄▀▀▀▀", "█     █  ▀█", "▀▄▄▄▄ ▀▄▄▄▀"];
const { version } = JSON.parse(
	fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };
const cwd = process.cwd().replace(os.homedir(), "~").replaceAll("\\", "/");

const menu = ["start", "settings", "sync-skills", "setup check"];
const fields: [keyof Config, string][] = [
	["endMode", "end mode"],
	["review", "review"],
	["fixRounds", "fix rounds"],
	["orchestrator", "orchestrator"],
	["claudeCoder", "claude coder"],
	["claudeAgents", "claude agents"],
	["geminiCoder", "gemini coder"],
	["geminiCoderAgents", "coder agents"],
	["geminiBulk", "gemini bulk"],
	["geminiBulkAgents", "bulk agents"],
];

const isAgentField = (key: keyof Config): key is (typeof agentFields)[number] =>
	(agentFields as readonly string[]).includes(key);

function Header() {
	return (
		<Box>
			<Box flexDirection="column" width={14}>
				{wordmark.map((row) => (
					<Text key={row}>
						{[...row].map((glyph, col) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: glyphs repeat, the column is the identity
							<Text key={col} color={gradient[col]}>
								{glyph}
							</Text>
						))}
					</Text>
				))}
			</Box>
			<Box flexDirection="column">
				<Text>
					<Text color={color.fg} bold>
						cg
					</Text>{" "}
					<Text color={color.dim}>{version}</Text>
				</Text>
				<Text color={color.dim}>claude × gemini</Text>
				<Text color={color.faint}>{cwd}</Text>
			</Box>
		</Box>
	);
}

type RowsProps = {
	rows: [string, string][];
	cursor: number;
	selected: string;
	idle: string;
};

function Rows({ rows, cursor, selected, idle }: RowsProps) {
	return (
		<Box flexDirection="column" marginTop={1}>
			{rows.map(([label, value], i) => (
				<Box key={label}>
					<Box width={16}>
						{i === cursor ? (
							<Text backgroundColor={color.orange} color={color.ink} bold>
								{` ${label} `}
							</Text>
						) : (
							<Text color={color.dim}>{` ${label}`}</Text>
						)}
					</Box>
					<Text color={i === cursor ? selected : idle}>{value}</Text>
				</Box>
			))}
		</Box>
	);
}

function App() {
	const { exit } = useApp();
	const [config, setConfig] = useState(loadConfig);
	const [screen, setScreen] = useState<"menu" | "settings">("menu");
	const [cursor, setCursor] = useState(0);
	const [status, setStatus] = useState<string[]>([]);
	const [pending, setPending] = useState<Fix[]>([]);

	useEffect(() => {
		if (status.length === 0 || pending.length > 0) return;
		const timer = setTimeout(() => setStatus([]), 2600);
		return () => clearTimeout(timer);
	}, [status, pending]);

	function select(item: string | undefined): void {
		if (item === "start") {
			setStatus(["→ launching claude with the cg plugin…"]);
			setTimeout(() => exit("start"));
		} else if (item === "settings") {
			setScreen("settings");
			setCursor(0);
		} else if (item === "sync-skills") {
			const { count, warnings } = sync();
			setStatus([
				`→ synced ${count} skills for claude and agy`,
				...warnings.map((w) => `! ${w}`),
			]);
		} else if (item === "setup check") {
			const warning = panelWarning(claudeVersion());
			setStatus([`→ ${toolStatus()}`, ...(warning ? [`! ${warning}`] : [])]);
			setPending(fixes.filter((fix) => fix.needed()));
		}
	}

	function change(step: number): void {
		const [key] = fields[cursor] ?? [];
		if (!key) return;
		let next: Config[keyof Config] | undefined;
		if (isAgentField(key)) {
			next = Math.max(1, config[key] + step);
		} else {
			const values = choices[key] as readonly Config[keyof Config][];
			next =
				values[
					(values.indexOf(config[key]) + step + values.length) % values.length
				];
		}
		const updated = { ...config, [key]: next };
		setConfig(updated);
		saveConfig(updated);
	}

	useInput((input, key) => {
		try {
			const fix = pending[0];
			if (fix) {
				if (input === "y") fix.apply();
				if (input === "y" || input === "n") setPending(pending.slice(1));
				return;
			}
			const count = screen === "menu" ? menu.length : fields.length;
			if (key.upArrow || input === "k") setCursor((cursor + count - 1) % count);
			else if (key.downArrow || input === "j") setCursor((cursor + 1) % count);
			else if (screen === "menu") {
				if (key.return) select(menu[cursor]);
				else if (input === "q") exit();
			} else if (key.escape || input === "q") {
				setScreen("menu");
				setCursor(1);
			} else if (key.return || input === " " || key.rightArrow) change(1);
			else if (key.leftArrow) change(-1);
		} catch (error) {
			setPending([]);
			setStatus([`! ${error instanceof Error ? error.message : error}`]);
		}
	});

	const descriptions = [
		"open claude with the cg plugin",
		`${config.endMode} · review ${config.review} · ${config.fixRounds} fix rounds`,
		"link shared skills for both",
		"claude, agy, gh, git",
	];
	const hints =
		screen === "menu"
			? "↑↓ move · enter select · q quit"
			: "↑↓ move · enter change · esc back";

	return (
		<Box flexDirection="column" paddingTop={1} paddingLeft={2}>
			<Header />
			{screen === "menu" ? (
				<Rows
					rows={menu.map((label, i) => [label, descriptions[i] ?? ""])}
					cursor={cursor}
					selected={color.dim}
					idle={color.ghost}
				/>
			) : (
				<Rows
					rows={fields.map(([key, label]) => {
						const value = String(config[key]);
						return [
							label,
							value.includes("carbon")
								? `${value} · needs Google AI Ultra`
								: value,
						];
					})}
					cursor={cursor}
					selected={color.fg}
					idle={color.dim}
				/>
			)}
			<Box flexDirection="column" marginTop={1}>
				{status.length === 0 && pending.length === 0 ? (
					<Text color={color.faint}>{hints}</Text>
				) : (
					<>
						{status.map((line) => (
							<Text key={line} color={color.dim}>
								{line}
							</Text>
						))}
						{pending[0] && (
							<Text color={color.fg}>{`${pending[0].question} (y/n)`}</Text>
						)}
					</>
				)}
			</Box>
		</Box>
	);
}

export function runApp(): Promise<unknown> {
	return render(<App />).waitUntilExit();
}
