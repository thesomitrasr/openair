import { css } from '@/styled-system/css'
import { Link } from '@/primitives'
import { useConfig } from '@/api/useConfig'
import { useTranslation } from 'react-i18next'

export const Footer = () => {
  const { t } = useTranslation('global', { keyPrefix: 'footer' })
  const { data } = useConfig()

  return (
    <footer
      className={css({
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '0.5rem 1.5rem',
        padding: '1rem',
        fontSize: '0.875rem',
        color: 'greyscale.700',
      })}
    >
      <Link to="/about">{t('about')}</Link>
      {data?.diagnostics?.connection_test_enabled && (
        <Link to="/test-connection">{t('connectionTest')}</Link>
      )}
    </footer>
  )
}
