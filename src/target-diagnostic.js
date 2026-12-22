export function describeTargetStatError(error) {
  switch (error?.code) {
    case "ENOENT":
      return "Target directory does not exist. Check the path or use . for the current directory.";
    case "ENOTDIR":
      return "A component of the target path is not a directory. Check the path.";
    default:
      return "Target directory is unavailable.";
  }
}
