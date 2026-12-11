import test from "node:test";
import assert from "node:assert/strict";
import { baseDicts, flatten } from "../src/lib/i18n";

const en = Object.keys(flatten(baseDicts.en)).sort();
for (const l of ["fr", "ar"] as const) {
  test(`${l} has exactly the same keys as en and no empty values`, () => {
    const f = flatten(baseDicts[l]);
    assert.deepEqual(Object.keys(f).sort(), en);
    for (const [k, v] of Object.entries(f)) if (!/noFaq/.test(k)) assert.ok(v.trim().length, `${l}.${k} is empty`);
  });
}
test("array lengths match", () => {
  for (const l of ["fr", "ar"] as const) {
    assert.equal(baseDicts[l].home.why.length, baseDicts.en.home.why.length);
    assert.equal(baseDicts[l].ai.capabilities.length, baseDicts.en.ai.capabilities.length);
    assert.equal(baseDicts[l].home.chips.length, baseDicts.en.home.chips.length);
  }
});
