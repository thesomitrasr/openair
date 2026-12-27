import { LinkButton } from '@/primitives'
import { useTranslation } from 'react-i18next'
import { useConfig } from '@/api/useConfig'
import { authUrl } from '@/features/auth/utils/authUrl'

export const LoginButton = ({
  variant = 'primary',
}: {
  variant?: 'primary' | 'secondary'
}) => {
  const { t } = useTranslation('global', { keyPrefix: 'login' })
  const { data } = useConfig()

  return (
    <LinkButton
      href={
        data?.local_sign_in
          ? `/sign-in?returnTo=${encodeURIComponent(window.location.href)}`
          : authUrl()
      }
      data-attr="login"
      variant={variant}
    >
      {t('buttonLabel')}
    </LinkButton>
  )
}
