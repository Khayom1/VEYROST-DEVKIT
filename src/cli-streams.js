// Keep report-stream errors bounded and distinct from repository findings.
// This does not change artifact writes or retry partially delivered output.
const STORAGE_ERRORS = new Map([
  ["ENOSPC", "Terminal output storage is full or its quota is exhausted."],
  ["EDQUOT", "Terminal output storage is full or its quota is exhausted."],
  ["EROFS", "Terminal output storage is read-only."],
  ["EIO", "Terminal output storage reported an I/O error."]
]);

export function installCliStreamHandlers(program) {
  for (const stream of [process.stdout, process.stderr]) {
    stream.on("error", error => {
      if (error.code === "EPIPE") {
        process.exitCode ||= 1;
        return;
      }
      const message = STORAGE_ERRORS.get(error.code);
      if (!message) throw error;
      // Preserve an already determined nonzero scan/gate result. A successful
      // result cannot be reported as delivered when its output failed.
      process.exitCode ||= 2;
      if (stream === process.stdout) {
        process.stderr.write(program + ": " + message + " Check the output destination.\n");
      }
    });
  }
}
