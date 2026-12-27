import { apiUrl } from '@/api/apiUrl'
import { fetchApi } from '@/api/fetchApi'
import { getConfig } from '@/api/useConfig'

export const logout = async () => {
  const { local_sign_in } = await getConfig()
  if (!local_sign_in) {
    window.location.href = apiUrl('/logout')
    return
  }
  await fetchApi('/openair/sign-out/', { method: 'POST' })
  window.location.href = '/'
}
