import type { QueryFunctionContext } from "@tanstack/react-query";

// useFileBytes supplies a stable array until the file is read again. An identity
// key avoids copying every byte into TanStack Query's serialized query hash.
const versions = new WeakMap<Uint8Array, number>();
let nextVersion = 0;

export function documentQuery<Page>(
  bytes: Uint8Array,
  render: (bytes: Uint8Array) => Promise<{ pages: string[] }>,
  prepare: (svg: string) => Page,
) {
  let version = versions.get(bytes);
  if (version === undefined) {
    version = ++nextVersion;
    versions.set(bytes, version);
  }
  return {
    queryKey: ["hwp-viewer/pages", version] as const,
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const { pages } = await render(bytes);
      // hwp.render cannot abort server work. Skip client processing on close or replacement.
      signal.throwIfAborted();
      if (!pages.length) throw new Error("The document has no pages to display.");
      return pages.map(prepare);
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  };
}
