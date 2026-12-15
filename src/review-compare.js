import { validateSnapshot } from "./review-snapshot.js";

const RANK = Object.freeze({info:0,low:1,medium:2,high:3,critical:4});
const order = (a,b) => a < b ? -1 : a > b ? 1 : 0;
function identity(finding) {
  return finding.ruleId + "\0" + (finding.location?.file || "") + "\0" + finding.fingerprint;
}
function groups(findings) {
  const result = new Map();
  for (const finding of findings) {
    const key = identity(finding);
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(finding);
  }
  for (const list of result.values()) list.sort((a,b) => RANK[b.severity] - RANK[a.severity] || (a.location?.line || 0) - (b.location?.line || 0));
  return result;
}
function checkPolicy(report) {
  return report.checks.map((check) => check.id + ":" + check.possible).sort().join("|");
}
function side(snapshot) {
  return {digest:snapshot.digest.value,generatedAt:snapshot.report.generatedAt,
    coverageComplete:snapshot.report.coverage.complete,coverage:snapshot.report.coverage};
}

/** Compare occurrences, never just distinct fingerprints. Missing partial evidence is unobserved. */
export function compareSnapshots(beforeInput, afterInput, options = {}) {
  const before = validateSnapshot(beforeInput);
  const after = validateSnapshot(afterInput);
  const failOn = options.failOn ?? "high";
  if (failOn !== "none" && !Object.hasOwn(RANK, failOn)) throw new TypeError("fail-on must be critical, high, medium, low, info or none.");
  const reasons = [];
  if (!before.report.coverage.complete) reasons.push("BEFORE_INCOMPLETE");
  if (!after.report.coverage.complete) reasons.push("AFTER_INCOMPLETE");
  if (before.report.coverage.policyFingerprint !== after.report.coverage.policyFingerprint) reasons.push("POLICY_MISMATCH");
  if (before.report.version !== after.report.version) reasons.push("TOOL_VERSION_MISMATCH");
  if (checkPolicy(before.report) !== checkPolicy(after.report)) reasons.push("CHECK_POLICY_MISMATCH");
  const comparable = reasons.length === 0;
  const previous = groups(before.report.findings);
  const current = groups(after.report.findings);
  const introduced = [], persisting = [], resolved = [], worsened = [], unobserved = [];
  for (const key of [...new Set([...previous.keys(), ...current.keys()])].sort(order)) {
    const oldItems = previous.get(key) || [];
    const newItems = current.get(key) || [];
    // Preserve equal-severity occurrences first; an added duplicate must not relabel existing debt.
    const remainingOld = [], remainingNew = [];
    for (const severity of ["critical","high","medium","low","info"]) {
      const oldSame = oldItems.filter((item) => item.severity === severity);
      const newSame = newItems.filter((item) => item.severity === severity);
      const equal = Math.min(oldSame.length,newSame.length);
      persisting.push(...newSame.slice(0,equal));
      remainingOld.push(...oldSame.slice(equal));
      remainingNew.push(...newSame.slice(equal));
    }
    const paired = Math.min(remainingOld.length, remainingNew.length);
    for (let index = 0; index < paired; index += 1) {
      if (RANK[remainingNew[index].severity] > RANK[remainingOld[index].severity]) {
        worsened.push({before:remainingOld[index],after:remainingNew[index]});
      } else persisting.push(remainingNew[index]);
    }
    introduced.push(...remainingNew.slice(paired));
    (comparable ? resolved : unobserved).push(...remainingOld.slice(paired));
  }
  const oldChecks = new Map(before.report.checks.map((check) => [check.id,check]));
  const newChecks = new Map(after.report.checks.map((check) => [check.id,check]));
  const checks = [...new Set([...oldChecks.keys(),...newChecks.keys()])].sort(order).map((id) => {
    const oldCheck = oldChecks.get(id) || null, newCheck = newChecks.get(id) || null;
    let change = "unchanged";
    if (!oldCheck) change = "added";
    else if (!newCheck) change = comparable ? "removed" : "unobserved";
    else if ((oldCheck.passed && !newCheck.passed) || newCheck.points / newCheck.possible < oldCheck.points / oldCheck.possible) change = "worsened";
    else if ((!oldCheck.passed && newCheck.passed) || newCheck.points / newCheck.possible > oldCheck.points / oldCheck.possible) change = "improved";
    return {id,before:oldCheck,after:newCheck,change};
  });
  const gateFindings = [...introduced, ...worsened.map((pair) => pair.after)];
  const failedFindings = failOn === "none" ? 0 : gateFindings.filter((finding) => RANK[finding.severity] >= RANK[failOn]).length;
  const incomplete = reasons.includes("BEFORE_INCOMPLETE") || reasons.includes("AFTER_INCOMPLETE");
  const status = incomplete ? "incomplete" : !comparable ? "incompatible" : failedFindings ? "fail" : "pass";
  return {
    kind:"veyrost-review-comparison",schemaVersion:1,comparable,status,reasons,failOn,
    exitCode:!comparable ? 4 : failedFindings ? 1 : 0,
    counts:{introduced:introduced.length,persisting:persisting.length,resolved:resolved.length,
      worsened:worsened.length,unobserved:unobserved.length,
      checkRegressions:checks.filter((check) => check.change === "worsened" || check.change === "removed").length,
      checkImprovements:checks.filter((check) => check.change === "improved" || (check.change === "added" && check.after.passed)).length},
    gate:{threshold:failOn,failedFindings},
    score:{before:before.report.summary.score,after:after.report.summary.score,
      delta:after.report.summary.score - before.report.summary.score,provisional:!comparable},
    before:side(before),after:side(after),
    introduced,persisting,resolved,worsened,unobserved,checks
  };
}
