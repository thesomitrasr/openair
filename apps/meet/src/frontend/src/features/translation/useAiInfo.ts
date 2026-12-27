import { useQuery } from '@tanstack/react-query'

type Service = { online: boolean; by: string }
export type AiInfo = {
  captions: Service
  translation: (Service & { languages: Record<string, string> }) | null
}

/** Who turns speech into text on this server, and who translates. openair/translate.mjs answers. */
export const useAiInfo = () =>
  useQuery<AiInfo>({
    queryKey: ['openair-ai'],
    queryFn: async () => {
      const answer = await fetch('/openair/ai')
      if (!answer.ok) throw new Error(`${answer.status}`)
      return answer.json()
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  }).data
