import { createSupabaseServerClient } from "@/lib/supabase/server";

type RpcClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type RpcArgs = Record<string, unknown> | undefined;

type RpcResult<TRow> = {
  data: TRow[];
  error: string | null;
};

export async function runSupabaseRpc<TRow>(
  supabase: RpcClient,
  fn: string,
  args?: RpcArgs,
): Promise<RpcResult<TRow>> {
  const { data, error } = await (supabase as never as {
    rpc: (
      name: string,
      params?: RpcArgs,
    ) => Promise<{ data: TRow[] | null; error: { message?: string } | null }>;
  }).rpc(fn, args);

  return {
    data: data ?? [],
    error: error?.message ?? null,
  };
}

export async function runServerRpc<TRow>(fn: string, args?: RpcArgs) {
  const supabase = await createSupabaseServerClient();
  return runSupabaseRpc<TRow>(supabase, fn, args);
}
