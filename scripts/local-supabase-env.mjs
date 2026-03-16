import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const TEST_USER = {
  email: "tecnico.teste@classops.local",
  password: "ClassOps123",
  nome: "Técnico de Teste",
};

export const SEED_IDS = {
  tecnico: 1,
  laboratorio: 1,
  estoque: 1,
  curso: 1,
  disciplina: 1,
  professor: 1,
  turma: 1,
  aula: 1,
  itemReagente: 1,
  itemConsumivel: 2,
  itemEquipamento: 3,
};

function parseEnvOutput(stdout) {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .reduce((acc, line) => {
      const separator = line.indexOf("=");
      if (separator <= 0) {
        return acc;
      }

      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim();
      acc[key] = value;
      return acc;
    }, {});
}

export async function getLocalSupabaseRawEnv() {
  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";

  try {
    const { stdout } = await execFileAsync(
      npxBin,
      ["supabase", "status", "-o", "env"],
      {
        cwd: process.cwd(),
        env: process.env,
      },
    );

    return parseEnvOutput(stdout);
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    throw new Error(
      "Não foi possível ler o ambiente local do Supabase. " +
        "Garanta que o Docker esteja instalado, em execução e que `npx supabase start` funcione.\n" +
        details,
    );
  }
}

export async function getLocalAppEnv() {
  const env = await getLocalSupabaseRawEnv();
  const apiUrl = env.API_URL ?? "http://127.0.0.1:54321";
  const anonKey = env.ANON_KEY ?? "";
  const serviceRoleKey = env.SERVICE_ROLE_KEY ?? "";

  if (!anonKey || !serviceRoleKey) {
    throw new Error(
      "As chaves locais do Supabase não foram encontradas em `supabase status -o env`.",
    );
  }

  return {
    NEXT_PUBLIC_SUPABASE_URL: apiUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
  };
}
