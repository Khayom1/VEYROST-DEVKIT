export const TOOL_NAME = "VEYROST-DEVKIT";
export const TOOL_VERSION = "0.3.0";
export const DEFAULT_CONFIG_FILE = "veyrost.config.json";
export const DEFAULT_MAX_FILES = 5000;
export const MAX_CONFIG_BYTES = 65536;
export const MAX_POLICY_PATTERNS = 1000;
export const MAX_PATTERN_LENGTH = 1024;
export const MAX_PATH_LENGTH = 4096;
export const MAX_IGNORE_STEPS = 10000000;
export const SCAN_POLICY_VERSION = "bounded-utf8-root-ignore-v2";
export const RULE_POLICY_VERSION = "hygiene9-secret3-material-v2";
export const DEFAULT_LIMITS = Object.freeze({
  maxFiles: DEFAULT_MAX_FILES, maxFileBytes: 1048576, maxTotalBytes: 16777216,
  maxDirectories: 5000, maxEntries: 50000, maxDepth: 32,
  maxFindings: 1000, maxIssues: 200
});
export const HARD_LIMITS = Object.freeze({
  maxFiles: 100000, maxFileBytes: 16777216, maxTotalBytes: 134217728,
  maxDirectories: 50000, maxEntries: 500000, maxDepth: 128,
  maxFindings: 10000, maxIssues: 2000
});
export const DEFAULT_EXCLUDED_DIRS = Object.freeze([".git", "node_modules", "coverage", "dist", "build"]);
export const TEXT_EXTENSIONS = Object.freeze([
  "js", "mjs", "cjs", "ts", "tsx", "jsx", "json", "md", "markdown", "txt",
  "yml", "yaml", "toml", "ini", "env", "sh", "bash", "zsh", "html", "css",
  "scss", "xml", "svg", "py", "rb", "go", "rs", "java", "kt", "php", "cs",
  "c", "cc", "cpp", "h", "hpp", "swift", "sql", "tf", "tfvars", "conf", "cfg", "properties"
]);
export const SCORE_BANDS = Object.freeze([
  { min:90, grade:"A", label:"Excellent" }, { min:80, grade:"B", label:"Good" },
  { min:70, grade:"C", label:"Fair" }, { min:60, grade:"D", label:"Needs attention" },
  { min:0, grade:"F", label:"Critical gaps" }
]);
