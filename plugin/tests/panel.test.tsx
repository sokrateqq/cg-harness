import { expect, test } from "claude-code/testing";

const files: Record<string, string> = {
	"T1.md": "# T1: config parser\n\nImplementer: sonnet\nStatus: done\n",
	"T2.md":
		"# T2: launcher footer\n\nImplementer: gemini-coder\nStatus: in progress\n",
	"T10.md":
		"# T10: setup check\n\nImplementer: sonnet\nStatus: fix (round 1)\n",
	"plan.md": "# Plan\n\nNo task fields here.\n",
};

const PANE = {
	plugin: "cg",
	component: "Pane",
	requestId: "cg-tasks",
	props: {
		title: "cg tasks",
		isFocused: false,
		bodyColumns: 40,
		placement: "dock",
		scroll: { offset: 0, bodyRows: 20 },
		view: {},
	},
} as const;

test("the panel lists tasks and reassigns to the other side", async ($, on) => {
	const submitted: string[] = [];
	on("command.register", () => ({ value: { command: "cg-panel" } }));
	on("ui.open", () => ({ value: { isPlaced: true } }));
	on("clock.every", () => ({ value: undefined }));
	on("fs.list", () => ({
		value: Object.keys(files).map((name) => ({
			name,
			kind: "file",
			size: 1,
			mtimeMs: 0,
			isLink: false,
		})),
	}));
	on("fs.read", (_, e) => ({
		value: files[e.path.split(/[\\/]/).pop() ?? ""],
	}));
	on("prompt.submit", (_, e) => {
		submitted.push(e.text);
		return { text: e.text };
	});
	on("session.start", (_, e) => ({ cwd: e.cwd }));

	await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });

	for (const surface of ["terminal", "desktop"] as const) {
		const ui = await $.ui.mount({ ...PANE, surface });
		expect((await ui.find({ type: "Text", text: /of 3 done/ }))?.text).toBe(
			"tasks  1 of 3 done",
		);
		expect(await ui.find({ type: "Text", text: /Plan/ })).toBe(undefined);
		expect(await ui.find({ type: "Button", key: "reassign-T1" })).toBe(
			undefined,
		);
		await ui.press({ key: "reassign-T2" });
		await ui.unmount();
	}
	expect(submitted[0]).toBe("Reassign task `T2` to sonnet.");

	const band = await $.ui.mount({
		plugin: "cg",
		surface: "terminal",
		component: "AbovePrompt",
		props: {
			hasSurvey: false,
			isCollapsed: false,
			isWorking: false,
			maxRows: 5,
			bodyColumns: 80,
			scroll: { offset: 0, bodyRows: 5 },
			view: {},
		},
	});
	expect((await band.find({ type: "Text", text: /^cg/ }))?.text).toBe(
		"cg  3 tasks · 1 at gemini-coder · 1 in fix",
	);
	await band.unmount();
});
