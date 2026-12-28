import { HTML_LOCALE_LIST } from "./html-locale.js";

export function renderHelp() {
  return [
    "VEYROST-DEVKIT — local repository health scanner",
    "",
    "Usage:",
    "  veyrost-devkit [directory] [options]",
    "",
    "Options:",
    "  --format <type>    text, json, markdown, html, svg, badge",
    "                     Aliases: terminal = text; md = markdown",
    "  --locale <code>    HTML interface: " + HTML_LOCALE_LIST + " (default en; --format html required)",
    "  --json             Shortcut for --format json",
    "  --output <file>, -o <file>  Write one NEW file outside the scanned directory (specify once)",
    "  --config <file>    Load one JSON configuration file (specify once)",
    "  --strict           Fail on low+ findings or a score below 80",
    "  --help, -h         Show this help",
    "  --version          Show tool version (standalone option)",
    "  --                 End options before a dash-prefixed directory",
    "",
    "Examples:",
    "  veyrost-devkit .",
    "  veyrost-devkit ./project --format markdown --output ../report.md",
    "  veyrost-devkit ./project --json -o=-report.json   (run outside ./project)",
    "  veyrost-devkit ./project --format svg --output ../health.svg",
    "  veyrost-devkit ./project --json",
    "  veyrost-devkit --json -- -project",
    "",
    "Choose one report format; conflicting --format/--json options are rejected.",
    "Relative --config paths start at the target directory.",
    "Relative --output paths start at the current working directory.",
    "Output parent directories must exist. Existing files and output symlinks are refused.",
    "Exit: 0 below threshold; 1 findings/strict; 2 invalid use; 3 internal; 4 incomplete.",
    "Use veyrost-review --help for portable snapshots and before/after review.",
    "Scanning is local. Results are advisory and heuristic."
  ].join("\n");
}
