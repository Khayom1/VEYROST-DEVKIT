export function renderHelp() {
  return [
    "VEYROST-DEVKIT — local repository health scanner",
    "",
    "Usage:",
    "  veyrost-devkit [directory] [options]",
    "",
    "Options:",
    "  --format <type>    text, json, markdown, html, svg, badge",
    "  --json             Shortcut for --format json",
    "  --output <file>    Write a NEW file outside the scanned directory",
    "  --config <file>    Load a JSON configuration file",
    "  --strict           Fail on low+ findings or a score below 80",
    "  --help, -h         Show this help",
    "  --                 End options before a dash-prefixed directory",
    "",
    "Examples:",
    "  veyrost-devkit .",
    "  veyrost-devkit ./project --format markdown --output ../report.md",
    "  veyrost-devkit ./project --format svg --output ../health.svg",
    "  veyrost-devkit ./project --json",
    "  veyrost-devkit --json -- -project",
    "",
    "Output parent directories must exist. Existing files and output symlinks are refused.",
    "Exit: 0 below threshold; 1 findings/strict; 2 invalid use; 3 internal; 4 incomplete.",
    "Use veyrost-review --help for portable snapshots and before/after review.",
    "Scanning is local. Results are advisory and heuristic."
  ].join("\n");
}
