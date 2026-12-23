import { API_PREFIX } from '@smy/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useSession } from '../auth/context';

/**
 * B47: himoyalangan fayl (yetkazish rasmi, imzo) — `<img src>` Bearer yubormaydi (401).
 * Fayl sessiya bilan yuklanadi va Blob URL qaytariladi. `url` — `/api/v1/files/...`.
 */
export function useAuthImage(url: string | null | undefined) {
  const session = useSession();
  const path = url ? (url.startsWith(API_PREFIX) ? url.slice(API_PREFIX.length) : url) : null;
  const q = useQuery({
    queryKey: ['auth-file', path],
    enabled: path !== null,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    queryFn: ({ signal }) => session.download(path ?? '', signal),
  });
  const blobUrl = useMemo(() => (q.data ? URL.createObjectURL(q.data) : null), [q.data]);
  useEffect(
    () => () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    },
    [blobUrl],
  );
  return {
    src: blobUrl,
    loading: q.isPending && path !== null,
    error: q.isError,
    retry: q.refetch,
  };
}
