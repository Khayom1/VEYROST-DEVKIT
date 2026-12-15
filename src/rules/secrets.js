import { createFinding } from "../findings.js";
import { DEFAULT_LIMITS } from "../constants.js";

export function scanSecretText(file, content, options = {}) {
  const text = String(content || "");
  const findings = [];
  const budget = options.budget || { remaining: DEFAULT_LIMITS.maxFindings, exceeded: false };
  const matcher = /(-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)|(\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})\b)|(\bAKIA[0-9A-Z]{16}\b)/g;
  let cursor = 0;
  let line = 1;
  for (let match; (match = matcher.exec(text)) !== null;) {
    if (budget.remaining <= 0) {
      budget.exceeded = true;
      options.onLimit?.();
      break;
    }
    while (cursor < match.index) {
      if (text.charCodeAt(cursor) === 10) line += 1;
      cursor += 1;
    }
    const ruleId = match[1] ? "SECRET001" : match[2] ? "SECRET002" : "SECRET003";
    const title = match[1] ? "Private key header" : match[2] ? "GitHub token pattern" : "AWS access key pattern";
    let material = match[0];
    if (match[1]) {
      const footer = match[0].replace("BEGIN", "END");
      const footerAt = text.indexOf(footer, matcher.lastIndex);
      const end = footerAt === -1 ? text.length : footerAt + footer.length;
      // A PEM block is one occurrence; consume it once. An unterminated block
      // consumes to EOF. Normalizing whitespace avoids line-wrap-only changes.
      material = text.slice(match.index, end).replace(/\s/g, "");
      matcher.lastIndex = end;
    }
    findings.push(createFinding({
      ruleId, title, severity: "high", file, line, material,
      message: "A credential-like pattern was found. No credential value is included in this report.",
      recommendation: "Verify the match, rotate any exposed credential, and remove it from version history."
    }));
    budget.remaining -= 1;
  }
  Object.defineProperty(findings, "complete", { value: !budget.exceeded, enumerable: false });
  return findings;
}
export function checkSecrets(scan) {
  const findings = (scan.secretFindings || []).flat();
  return { id: "secrets", passed: findings.length === 0, points: findings.length === 0 ? 20 : 0, possible: 20, findings };
}
