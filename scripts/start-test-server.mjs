import { spawn } from "node:child_process";
import process from "node:process";

import { getLocalAppEnv } from "./local-supabase-env.mjs";

async function main() {
  const localEnv = await getLocalAppEnv();
  const nextBin =
    process.platform === "win32"
      ? "node_modules/.bin/next.cmd"
      : "node_modules/.bin/next";

  const child = spawn(nextBin, ["start", "--hostname", "127.0.0.1", "--port", "3000"], {
    cwd: process.cwd(),
    stdio: "inherit",
    env: {
      ...process.env,
      ...localEnv,
    },
  });

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
