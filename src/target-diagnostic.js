export function describeTargetStatError(error) {
  switch (error?.code) {
    case "ENOENT":
      return "Target directory does not exist. Check the path or use . for the current directory.";
    case "ENOTDIR":
      return "A component of the target path is not a directory. Check the path.";
    case "EACCES":
    case "EPERM":
      return "Target directory access was denied. Check that you have permission to read it.";
    case "ELOOP":
      return "Target path contains a symbolic-link loop. Choose a path without a loop.";
    case "ENAMETOOLONG":
      return "Target path is too long for the operating system. Use a shorter path.";
    default:
      return "Target directory is unavailable.";
  }
}
