// Opens an SSH tunnel from this computer to the MongoDB on your server (127.0.0.1:27017 there -> 127.0.0.1:27018 here).
// Set MONGO_SSH_TARGET (for example "ubuntu@203.0.113.10") in .env.local, then run:  npm run mongo:tunnel
// Keep this window open while you use Users, History and Tokens in the admin panel.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim()]),
);
const target = process.env.MONGO_SSH_TARGET || env.MONGO_SSH_TARGET;
const port = process.env.MONGO_TUNNEL_PORT || env.MONGO_TUNNEL_PORT || "27018";
if (!target) {
  console.error('Set MONGO_SSH_TARGET in .env.local first, for example MONGO_SSH_TARGET=ubuntu@203.0.113.10');
  process.exit(1);
}
console.log(`Tunnel: localhost:${port} -> ${target} -> 127.0.0.1:27017. Keep this window open. Press Ctrl+C to stop.`);
const ssh = spawn("ssh", ["-N", "-o", "ServerAliveInterval=30", "-o", "ExitOnForwardFailure=yes", "-L", `${port}:127.0.0.1:27017`, target], { stdio: "inherit" });
ssh.on("exit", (code) => process.exit(code ?? 0));
ssh.on("error", (e) => {
  console.error("Could not start ssh:", e.message, "\nInstall the Windows 'OpenSSH Client' feature or use PuTTY with a local port forward 27018 -> 127.0.0.1:27017.");
  process.exit(1);
});
