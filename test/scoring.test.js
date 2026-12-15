import test from "node:test";
import assert from "node:assert/strict";
import { scoreRepository } from "../src/scoring.js";
import { getScoreGrade } from "../src/score-explain.js";

const healthy = { hasReadme:true, hasLicense:true, hasGitignore:true, hasPackageJson:true,
  packageJson:{scripts:{test:"node --test"}}, hasTests:true, hasCi:true, hasContributing:true,
  hasSecurityPolicy:true, hasChangelog:true, secrets:[] };

test("legacy scoring keeps the changelog weight within the public 100-point scale", () => {
  const result = scoreRepository(healthy);
  assert.equal(result.score, 100);
  assert.equal(result.grade, "A");
  assert.equal(result.earnedPoints, 105);
  assert.equal(result.possiblePoints, 105);
  assert.deepEqual(result.recommendations, []);
  assert.ok(result.checks.some((check) => check.name === "CHANGELOG.md" && check.points === 5));
});

test("missing controls retain their weighted remediation impact", () => {
  const result = scoreRepository({ ...healthy, hasReadme:false, hasLicense:false, hasTests:false, secrets:[{type:"token-like"}] });
  assert.equal(result.earnedPoints, 45);
  assert.equal(result.possiblePoints, 105);
  assert.equal(result.score, 43);
  assert.equal(result.grade, "F");
  assert.ok(result.recommendations.length >= 4);
});

test("a detected secret removes twenty raw points without changing the denominator", () => {
  const result = scoreRepository({ ...healthy, secrets:[{type:"token-like"}] });
  assert.equal(result.earnedPoints, 85);
  assert.equal(result.score, 81);
  assert.equal(result.grade, "B");
});

test("legacy and report grade bands agree for every combination of controls", () => {
  const flags = ["hasReadme", "hasLicense", "hasGitignore", "hasPackageJson", "hasTests", "hasCi", "hasContributing", "hasSecurityPolicy", "hasChangelog"];
  for (let mask = 0; mask < 2 ** flags.length; mask += 1) {
    const scan = { ...healthy };
    for (let index = 0; index < flags.length; index += 1) scan[flags[index]] = Boolean(mask & (1 << index));
    for (const secrets of [[], [{type:"token-like"}]]) {
      const result = scoreRepository({ ...scan, secrets });
      assert.ok(Number.isInteger(result.score) && result.score >= 0 && result.score <= 100);
      assert.equal(result.grade, getScoreGrade(result.score).grade);
      assert.equal(result.earnedPoints, result.checks.reduce((sum, check) => sum + check.points, 0));
    }
  }
});
