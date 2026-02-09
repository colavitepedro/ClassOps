"use server";

export async function ping() {
  return {
    status: "ok",
    timestamp: new Date().toISOString(),
  };
}
