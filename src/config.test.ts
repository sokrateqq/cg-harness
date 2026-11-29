import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadConfig } from "./config.ts";

test("loadConfig keeps valid fields and falls back per field", () => {
	const file = path.join(
		fs.mkdtempSync(path.join(os.tmpdir(), "cg-")),
		"c.json",
	);
	assert.equal(loadConfig(file).fixRounds, 2);
	fs.writeFileSync(
		file,
		JSON.stringify({ endMode: "pr", fixRounds: 9, claudeAgents: 12 }),
	);
	const config = loadConfig(file);
	assert.equal(config.endMode, "pr");
	assert.equal(config.fixRounds, 2);
	assert.equal(config.orchestrator, "opus");
	assert.equal(config.claudeAgents, 12);
	fs.writeFileSync(file, JSON.stringify({ claudeAgents: 0.5 }));
	assert.equal(loadConfig(file).claudeAgents, 3);
});
