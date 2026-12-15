import { digest, canonicalJson } from "./coverage.js";
const SEVERITIES = new Set(["critical", "high", "medium", "low", "info"]);
const MATERIAL_OCCURRENCE = Symbol("material-occurrence");

export function findingFingerprint({ ruleId, title, message, location }, materialDigest = null) {
  return digest(canonicalJson({
    version: 1, ruleId, file: location?.file || null,
    identity: materialDigest === null ? { title, message } : { materialDigest }
  }));
}
export function createFinding({
  ruleId, title, message, severity = "info", file = null, line = null,
  recommendation = null, fingerprint = null, material = undefined
}) {
  if (!ruleId || !title || !message) throw new Error("ruleId, title, and message are required.");
  if (!SEVERITIES.has(severity)) throw new Error("Unsupported finding severity.");
  if (fingerprint !== null && !/^[a-f0-9]{64}$/.test(fingerprint)) throw new Error("Invalid finding fingerprint.");
  const finding = { ruleId, title, message, severity, location: file ? { file, line } : null, recommendation };
  finding.fingerprint = fingerprint || findingFingerprint(finding, material === undefined ? null : digest(material));
  if (material !== undefined) Object.defineProperty(finding, MATERIAL_OCCURRENCE, { value: true });
  return finding;
}
export function deduplicateFindings(findings) {
  const seen = new Set();
  return findings.filter((finding) => {
    // Each detected credential is an occurrence. Identical repeated credentials
    // retain equal identities and multiplicity for before/after comparisons.
    if (finding[MATERIAL_OCCURRENCE]) return true;
    const key = JSON.stringify([finding.ruleId, finding.location?.file, finding.location?.line, finding.message]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function countBySeverity(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  return counts;
}
