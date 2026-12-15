import { test } from "node:test";
import assert from "node:assert/strict";
import { courtName } from "./courts.ts";

test("court name uses the saved label, else Court n", () => {
  const labels = ["Center Court", "", "  "];
  assert.equal(courtName(1, labels), "Center Court");
  assert.equal(courtName(2, labels), "Court 2");
  assert.equal(courtName(3, labels), "Court 3");
  assert.equal(courtName(4, labels), "Court 4");
  assert.equal(courtName(1, undefined), "Court 1");
});
