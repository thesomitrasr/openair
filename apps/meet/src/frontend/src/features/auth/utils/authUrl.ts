import { apiUrl } from '@/api/apiUrl'
import { queryClient } from '@/api/queryClient'
import { keys } from '@/api/queryKeys'

export const authUrl = ({
  silent = false,
  returnTo = window.location.href,
} = {}) => {
  const config = queryClient.getQueryData<{ local_sign_in?: boolean }>([
    keys.config,
  ])
  if (config?.local_sign_in)
    return `/sign-in?returnTo=${encodeURIComponent(returnTo)}`
  return apiUrl(
    `/authenticate/?silent=${encodeURIComponent(silent)}&returnTo=${encodeURIComponent(returnTo)}`
  )
}
