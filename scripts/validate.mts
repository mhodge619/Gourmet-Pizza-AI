try {
  await import("../src/lib/menu/load.ts");
  console.log("Data OK");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
