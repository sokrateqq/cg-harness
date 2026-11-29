import assert from "node:assert/strict";
import { test } from "node:test";
import { panelWarning } from "./setup.ts";

test("panelWarning only warns below the tested Claude Code version", () => {
	assert.equal(panelWarning("2.1.332 (Claude Code)"), undefined);
	assert.equal(panelWarning("2.2.0 (Claude Code)"), undefined);
	assert.equal(panelWarning("3.0.0"), undefined);
	assert.equal(panelWarning(""), undefined);
	assert.match(panelWarning("2.1.99 (Claude Code)") ?? "", /^claude 2\.1\.99 /);
	assert.match(panelWarning("1.9.400") ?? "", /needs 2\.1\.332/);
});
