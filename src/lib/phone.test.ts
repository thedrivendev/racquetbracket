import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPhoneInput, toE164 } from "./phone.ts";

test("phone field formats input as 111-111-1111", () => {
  const cases: [string, string][] = [
    ["2", "2"],
    ["234", "234"],
    ["2345", "234-5"],
    ["234567", "234-567"],
    ["2345678901", "234-567-8901"],
    ["(234) 567-8901", "234-567-8901"],
    ["+1 234 567 8901", "234-567-8901"],
    ["23456789012345", "234-567-8901"],
    ["abc", ""],
  ];
  for (const [input, expected] of cases) assert.equal(formatPhoneInput(input), expected, input);
});

test("a formatted number matches the stored E.164 number", () => {
  assert.equal(toE164("234-567-8901"), "+12345678901");
});
