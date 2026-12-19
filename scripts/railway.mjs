import { access, constants, mkdir } from "node:fs/promises";

const { PORT, RAILWAY_VOLUME_MOUNT_PATH, RAILWAY_VOLUME_NAME, RAILWAY_PROJECT_ID } = process.env;
if (!RAILWAY_PROJECT_ID || !RAILWAY_VOLUME_NAME || RAILWAY_VOLUME_MOUNT_PATH !== "/data") {
  throw new Error("Railway startup requires a persistent volume attached at /data. For local use run npm run dev.");
}
if (!PORT || !/^[0-9]+$/.test(PORT)) throw new Error("Missing Railway port.");
if (!/^[0-9a-f]{32}$/.test(process.env.STAFF_ACCESS_CODE ?? "")) {
  throw new Error("Set a private 32-character lowercase hex STAFF_ACCESS_CODE.");
}
await mkdir("/data/pilot", {recursive:true, mode:0o700});
await access("/data/pilot", constants.R_OK | constants.W_OK);
process.env.PIZZA_MODE = "railway";
process.argv = [process.execPath, process.argv[1], "start", "--hostname", "0.0.0.0", "--port", PORT];
await import("./next.mjs");
