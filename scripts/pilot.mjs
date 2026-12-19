import { randomBytes } from "node:crypto";
import { access } from "node:fs/promises";

// This launcher is for local rehearsal only. Never bind the pilot to a LAN.
try {
  await access(".next/BUILD_ID");
} catch {
  console.error("Run npm.cmd run build before starting the pilot.");
  process.exit(1);
}
process.env.PIZZA_MODE = "pilot";
process.env.STAFF_ACCESS_CODE = randomBytes(16).toString("hex");
console.log("Local staff pilot at http://127.0.0.1:3109/dashboard");
console.log("Private staff code for this run (do not share or screenshot):", process.env.STAFF_ACCESS_CODE);
process.argv = [process.execPath, process.argv[1], "start", "--hostname", "127.0.0.1", "--port", "3109"];
await import("./next.mjs");
