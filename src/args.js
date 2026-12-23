function requireValue(option, value, separated = false) {
  if (!value || (separated && value.startsWith("-"))) {
    throw new Error(option + " requires a value (use = or ./ for dash-prefixed paths)");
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
    if (arg === "--version") throw new Error("Use --version by itself.");
    if (arg==="--help" || arg==="-h") result.help=true;
    else if (arg==="--strict") result.strict=true;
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
    else if (arg==="--config" || arg.startsWith("--config=")) {
      if (result.config !== null) throw new Error("Specify the configuration file only once (use --config).");
      result.config = arg === "--config" ? requireValue(arg, argv[++i], true) :
        requireValue("--config", arg.slice(9));
    }
    else throw new Error("Unknown option. Use --help for supported options.");
  }
  return result;
}
