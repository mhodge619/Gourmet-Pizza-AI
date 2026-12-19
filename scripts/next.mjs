// Keep Next's anonymous telemetry off for the local demo.
process.env.NEXT_TELEMETRY_DISABLED = "1";
await import("next/dist/bin/next");
