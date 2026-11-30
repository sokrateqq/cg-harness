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
	assert.equal(loadConfig(file).review, "auto");
	assert.equal(loadConfig(file).fixRounds, 2);
	assert.equal(loadConfig(file).geminiBulkAgents, 2);
	fs.writeFileSync(
		file,
		JSON.stringify({
			endMode: "pr",
			review: "end",
			fixRounds: 9,
			claudeAgents: 12,
			geminiCoder: "gemini-4-carbon-high",
			geminiBulk: "hydrogen",
			geminiCoderAgents: 5,
		}),
	);
	const config = loadConfig(file);
	assert.equal(config.endMode, "pr");
	assert.equal(config.review, "end");
	assert.equal(config.fixRounds, 2);
	assert.equal(config.orchestrator, "opus");
	assert.equal(config.claudeAgents, 12);
	assert.equal(config.geminiCoder, "gemini-4-carbon-high");
	assert.equal(config.geminiBulk, "gemini-4-hydrogen-medium");
	assert.equal(config.geminiCoderAgents, 5);
	fs.writeFileSync(
		file,
		JSON.stringify({
			review: "always",
			claudeAgents: 0.5,
			geminiBulkAgents: 0,
		}),
	);
	assert.equal(loadConfig(file).review, "auto");
	assert.equal(loadConfig(file).claudeAgents, 3);
	assert.equal(loadConfig(file).geminiBulkAgents, 2);
});
