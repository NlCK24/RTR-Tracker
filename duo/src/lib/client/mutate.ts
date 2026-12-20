"use client";

import { mutate as globalMutate } from "swr";

/**
 * Optimistic update helper: apply `update` to the cached value at `key`
 * immediately, run `request`, then revalidate. Rolls back on error.
 */
export async function optimistic<T>(key: string, update: (cur: T) => T, request: () => Promise<unknown>) {
  await globalMutate<T>(
    key,
    async (cur) => {
      await request();
      return cur === undefined ? cur : update(cur); // then revalidate to converge with the server
    },
    {
      optimisticData: (cur) => (cur === undefined ? (cur as unknown as T) : update(cur)),
      rollbackOnError: true,
      revalidate: true,
    },
  );
}

/** Revalidate every cached key starting with any of the prefixes. */
export function refresh(...prefixes: string[]) {
  return globalMutate((k) => typeof k === "string" && prefixes.some((p) => k.startsWith(p)));
}
