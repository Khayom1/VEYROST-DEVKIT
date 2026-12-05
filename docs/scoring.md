# Scoring model

The health score is a weighted maintenance signal. Each rule contributes points only when its check passes.

| Check | Maximum |
|---|---:|
| README quality | 15 |
| License presence and recognition | 10 |
| Common ignore entries | 5 |
| Package metadata and test command | 10 |
| Automated test files | 15 |
| GitHub Actions workflow | 15 |
| Contribution and security documentation | 10 |
| Changelog presence | 5 |
| No detected secret patterns | 20 |
| **Total** | **105** |

## Grade bands

- **A (95–105):** strong baseline across checked practices.
- **B (85–94):** good baseline with a small number of improvements.
- **C (75–84):** several important practices need attention.
- **D (65–74):** multiple foundational gaps remain.
- **F (0–64):** critical baseline checks are missing or failing.

A score is not a security rating, compliance statement, or guarantee that a project is safe. Rule coverage is intentionally limited and must be read alongside findings.
