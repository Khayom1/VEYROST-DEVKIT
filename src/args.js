import { isHtmlLocale, HTML_LOCALE_LIST } from "./html-locale.js";

function requireValue(option, value, separated = false) {
  if (!value || (separated && value.startsWith("-"))) {
    const hint = ["--format", "--locale"].includes(option)
      ? " (see --help for supported choices)"
      : " (use = or ./ for dash-prefixed paths)";
    throw new Error(option + " requires a value" + hint);
  }
  return value;
}

const reportFormats = new Set(["text","terminal","json","markdown","md","html","svg","badge"]);
function canonicalFormat(format) {
  if (format === "terminal") return "text";
  if (format === "md") return "markdown";
  return format;
}

export function parseArgs(argv) {
  const result = { target:".", format:"text", output:null, config:null, help:false, version:false, strict:false };
  if (argv.length === 1 && argv[0] === "--version") { result.version = true; return result; }
  let targetSet = false;
  let afterSeparator = false;
  let chosenFormat;
  function selectFormat(format) {
    if (["summary","summary-md","summary-json"].includes(format)) {
      throw new Error("Compact comparison summaries require veyrost-review compare. Run veyrost-review compare --help.");
    }
    if (!reportFormats.has(format)) throw new Error("Unsupported format. Use --help for report formats.");
    const canonical = canonicalFormat(format);
    if (chosenFormat !== undefined && chosenFormat !== canonical) {
      throw new Error("Choose one report format (use --format or --json).");
    }
    chosenFormat = canonical;
    result.format = format;
  }
  for (let i=0;i<argv.length;i+=1) {
    const arg = argv[i];
    if (!afterSeparator && arg==="--") { afterSeparator=true; continue; }
    if (afterSeparator || !arg.startsWith("-")) {
      if (targetSet) throw new Error("Unexpected argument. Specify one target directory; see --help.");
      result.target=arg;
      targetSet=true;
      continue;
    }
    const attachedSwitch = /^(--strict|--json|--help|-h|--version)=/.exec(arg);
    if (attachedSwitch) throw new Error(attachedSwitch[1] + " does not take a value.");
    if (arg === "--version") throw new Error("Use --version by itself.");
    if (arg==="--help" || arg==="-h") result.help=true;
    else if (arg==="--strict") result.strict=true;
    else if (arg==="--quiet-save" || arg.startsWith("--quiet-save=")) {
      if (arg!=="--quiet-save") throw new Error("--quiet-save does not take a value.");
      if (result.quietSave) throw new Error("Specify --quiet-save only once.");
      result.quietSave=true;
    }
    else if (arg === "--locales" || arg.startsWith("--locales=")) {
      throw new Error("For the language list, run veyrost-review guide --locales. Use --locale CODE with --format html to select the scanner report language.");
    }
    else if (arg === "--fail-on" || arg.startsWith("--fail-on=")) {
      throw new Error("Set failOn in veyrost.config.json or a --config file; --fail-on belongs to veyrost-review compare.");
    }
    else if (arg==="--json") selectFormat("json");
    else if (arg==="--format") { selectFormat(requireValue(arg, argv[++i], true)); }
    else if (arg.startsWith("--format=")) selectFormat(requireValue("--format", arg.slice(9)));
    else if (arg==="--output" || arg==="-o" || arg.startsWith("--output=") || arg.startsWith("-o=")) {
      if (result.output !== null) throw new Error("Specify the output file only once (use --output or -o).");
      const equal = arg.indexOf("=");
      result.output = equal < 0 ? requireValue(arg, argv[++i], true) :
        requireValue(arg.slice(0, equal), arg.slice(equal + 1));
    }
    else if (arg==="--locale" || arg.startsWith("--locale=")) {
      if (result.locale !== undefined) throw new Error("Specify the HTML report locale only once (--locale).");
      result.locale = arg === "--locale" ? requireValue(arg, argv[++i], true) : requireValue("--locale", arg.slice(9));
      if (!isHtmlLocale(result.locale)) throw new Error("HTML report locale must be one of: " + HTML_LOCALE_LIST + ".");
    }
    else if (arg==="--config" || arg.startsWith("--config=")) {
      if (result.config !== null) throw new Error("Specify the configuration file only once (use --config).");
      result.config = arg === "--config" ? requireValue(arg, argv[++i], true) :
        requireValue("--config", arg.slice(9));
    }
    else throw new Error("Unknown option. Use --help for supported options.");
  }
  if (result.quietSave && !result.output && !result.help) throw new Error("--quiet-save requires --output FILE.");
  if (result.locale !== undefined && result.format !== "html" && !result.help) throw new Error("--locale requires --format html.");
  return result;
}
