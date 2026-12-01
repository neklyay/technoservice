import { spawn } from "node:child_process";
const args = process.argv.slice(2);
const option = (name, fallback) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const proc = spawn(
  process.platform === "win32" ? "python" : "python3",
  [
    "-m",
    "http.server",
    option("--port", "5173"),
    "--bind",
    option("--host", "127.0.0.1"),
    "--directory",
    "docs",
  ],
  { stdio: "inherit" },
);
proc.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => proc.kill(signal));
