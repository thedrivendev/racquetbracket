import { test } from "node:test";
import assert from "node:assert/strict";
import { randomizeCourts, type RandomizerPlayer } from "./randomizer.ts";

const mk = (levels: number[]): RandomizerPlayer[] =>
  levels.map((ntrp, i) => ({ id: `p${i}`, name: `Player ${i}`, ntrp }));

const pairsOf = (r: ReturnType<typeof randomizeCourts>, format: "singles" | "doubles") =>
  r.courts.flatMap((c) => (format === "singles" ? [[c.team1[0], c.team2[0]]] : [c.team1, c.team2]));

test("spec example: Smith 3.0 never pairs Doe 3.5 with Jolley 3.5", () => {
  const players = [
    { id: "smith", name: "John Smith", ntrp: 3.0 },
    { id: "doe", name: "John Doe", ntrp: 3.5 },
    { id: "jolley", name: "Mike Jolley", ntrp: 3.5 },
  ];
  for (let i = 0; i < 500; i++) {
    const r = randomizeCourts(players, { format: "singles", courts: 1, mode: "combo" });
    const ids = [r.courts[0].team1[0].id, r.courts[0].team2[0].id].sort();
    assert.ok(ids.includes("smith"), `got ${ids}`);
    assert.equal(r.sittingOut.length, 1);
    assert.notEqual(r.sittingOut[0].id, "smith");
  }
});

test("combo doubles: every partnership mixes levels when feasible", () => {
  for (let i = 0; i < 500; i++) {
    const players = mk([3.0, 3.0, 3.5, 3.5, 3.5, 4.0, 4.0, 3.5, 3.0, 4.5, 3.5, 3.5]);
    const r = randomizeCourts(players, { format: "doubles", courts: 3, mode: "combo" });
    assert.equal(r.courts.length, 3);
    for (const [a, b] of pairsOf(r, "doubles")) assert.notEqual(a.ntrp, b.ntrp);
    assert.equal(r.warnings.length, 0);
  }
});

test("combo picks sit-outs from the dominant level so pairs can still mix", () => {
  for (let i = 0; i < 300; i++) {
    // 6 x 3.5 and 2 x 4.0, one doubles court (4 slots): 3.5s must sit out.
    const players = mk([3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 4.0, 4.0]);
    const r = randomizeCourts(players, { format: "doubles", courts: 1, mode: "combo" });
    for (const [a, b] of pairsOf(r, "doubles")) assert.notEqual(a.ntrp, b.ntrp);
    assert.ok(r.sittingOut.every((p) => p.ntrp === 3.5));
  }
});

test("combo warns when same-level pairs are unavoidable", () => {
  const r = randomizeCourts(mk([3.5, 3.5, 3.5, 4.0]), { format: "doubles", courts: 1, mode: "combo" });
  assert.equal(r.courts.length, 1);
  assert.ok(r.warnings.some((w) => w.includes("share an NTRP level")));
});

test("random mode fills courts and reports sit-outs", () => {
  const r = randomizeCourts(mk([3, 3, 3, 3, 3, 3, 3, 3, 3]), { format: "doubles", courts: 4, mode: "random" });
  assert.equal(r.courts.length, 2);
  assert.equal(r.sittingOut.length, 1);
  const ids = new Set(r.courts.flatMap((c) => [...c.team1, ...c.team2]).map((p) => p.id));
  assert.equal(ids.size, 8);
});

test("not enough players", () => {
  const r = randomizeCourts(mk([3, 3, 3]), { format: "doubles", courts: 2, mode: "combo" });
  assert.equal(r.courts.length, 0);
  assert.equal(r.sittingOut.length, 3);
});
