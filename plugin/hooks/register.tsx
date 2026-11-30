import type { EngineInterface, Register } from "claude-code";
import { atom, read, update } from "claude-code";
import type { Task } from "../types";

const PANE = "cg-tasks";
const DIR = ".agents/tasks";
const tasks = atom({ plugin: "cg", key: "tasks" } as const, [], {
	shape: "tasks-1",
});

const colors = {
	orange: "#D97757",
	fg: "#D6D6D6",
	dim: "#7A7A7A",
	faint: "#4A4A4A",
};

function parseTask(text: string): Task | undefined {
	const heading = text.match(/^#\s+([^:\n]+):\s*(.+)$/m);
	const implementer = text.match(/^Implementer:\s*(\S+)/m)?.[1];
	const status = text.match(/^Status:\s*(.+?)\s*$/m)?.[1];
	if (!heading?.[1] || !heading[2] || !implementer || !status) return;
	return {
		id: heading[1].trim(),
		title: heading[2].trim(),
		implementer,
		status,
	};
}

function summary(list: Task[]): string | undefined {
	if (list.every((t) => t.status === "done")) return;
	const count = (pick: (t: Task) => boolean) => list.filter(pick).length;
	const parts = [`${list.length} ${list.length === 1 ? "task" : "tasks"}`];
	const working = list.filter((t) => t.status === "in progress");
	for (const who of new Set(working.map((t) => t.implementer))) {
		parts.push(
			`${count((t) => working.includes(t) && t.implementer === who)} at ${who}`,
		);
	}
	const review = count((t) => t.status === "review");
	const fix = count((t) => t.status.startsWith("fix"));
	const open = count((t) => t.status === "open");
	if (review) parts.push(`${review} in review`);
	if (fix) parts.push(`${fix} in fix`);
	if (open) parts.push(`${open} open`);
	return parts.join(" · ");
}

const target = (implementer: string) =>
	implementer === "sonnet" ? "gemini-coder" : "sonnet";

function statusColor(status: string): string {
	if (status === "in progress" || status.startsWith("fix"))
		return colors.orange;
	if (status === "review") return colors.fg;
	return status === "done" ? colors.faint : colors.dim;
}

async function refresh($: EngineInterface): Promise<void> {
	const entries = await $.fs.list(DIR).catch(() => []);
	const found: Task[] = [];
	for (const entry of entries) {
		if (entry.kind !== "file" || !entry.name.endsWith(".md")) continue;
		const task = parseTask(await $.fs.read(`${DIR}/${entry.name}`));
		if (task) found.push(task);
	}
	found.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	const next = JSON.stringify(found);
	await update($, tasks, (old) => (JSON.stringify(old) === next ? old : found));
}

export const register: Register = (on) => {
	on("session.start", async ($, e, next) => {
		await $.command.register({
			name: "cg-panel",
			description: "Open or close the cg task panel",
			immediate: true,
		});
		await refresh($);
		$.clock.every(2000, () => void refresh($));
		void $.ui.open({ id: PANE, title: "cg tasks", columns: 40 });
		return next(e);
	});

	on("command.run", { command: "cg-panel" }, async ($) => {
		const isOpen = (await $.ui.panes()).some((p) => p.id === PANE);
		if (isOpen) await $.ui.close({ id: PANE });
		else await $.ui.open({ id: PANE, title: "cg tasks", columns: 40 });
		return { text: isOpen ? "cg panel closed." : "cg panel opened." };
	});

	on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
		const { Box, Button, Text } = $.ui.resolve(e);
		const list = await read($, tasks);
		if (list.length === 0) {
			return <Text color={colors.dim}>no tasks yet · /cg:go plans them</Text>;
		}
		const done = list.filter((t) => t.status === "done").length;
		let hotkey = 0;
		return (
			<Box flexDirection="column">
				<Text>
					<Text color={colors.fg} bold>
						tasks
					</Text>
					<Text color={colors.dim}>
						{"  "}
						{done} of {list.length} done
					</Text>
				</Text>
				<Text> </Text>
				{list.map((t) => {
					const isDone = t.status === "done";
					const key = !isDone && hotkey < 9 ? String(++hotkey) : undefined;
					return (
						<Box flexDirection="column" key={t.id}>
							<Text wrap="truncate-end">
								<Text color={colors.dim}>{t.id.padEnd(4)}</Text>
								<Text color={isDone ? colors.faint : colors.fg}>{t.title}</Text>
							</Text>
							<Box justifyContent="space-between">
								<Text>
									<Text color={colors.dim}>
										{"    "}
										{t.implementer} ·{" "}
									</Text>
									<Text color={statusColor(t.status)}>{t.status}</Text>
								</Text>
								{!isDone && (
									<Button
										key={`reassign-${t.id}`}
										label="reassign"
										plain
										hotkey={key}
										onPress={() =>
											void $.prompt.submit({
												text: `Reassign task \`${t.id}\` to ${target(t.implementer)}.`,
											})
										}
									/>
								)}
							</Box>
						</Box>
					);
				})}
			</Box>
		);
	});

	on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
		const line = e.props.hasSurvey ? undefined : summary(await read($, tasks));
		if (!line) return next(e);
		const { Text } = $.ui.resolve(e);
		return (
			<Text>
				<Text color={colors.fg} bold>
					cg
				</Text>
				<Text color={colors.dim}>
					{"  "}
					{line}
				</Text>
			</Text>
		);
	});
};
