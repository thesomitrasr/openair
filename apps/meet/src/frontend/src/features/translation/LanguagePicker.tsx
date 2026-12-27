import { useTranslation } from 'react-i18next'
import { useSnapshot } from 'valtio'
import { css } from '@/styled-system/css'
import { translationStore } from './store'
import { useAiInfo } from './useAiInfo'

const FIRST = ['en', 'hi']

/** The language's own name for itself, such as हिन्दी. */
const ownName = (code: string, fallback: string) => {
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code)
    return name && name !== code
      ? name.charAt(0).toLocaleUpperCase(code) + name.slice(1)
      : fallback
  } catch {
    return fallback
  }
}

/** One choice for captions and chat. Shows nothing when the server can't translate. */
export const LanguagePicker = ({ dark = false }: { dark?: boolean }) => {
  const { t } = useTranslation('rooms', { keyPrefix: 'translation' })
  const { to } = useSnapshot(translationStore)
  const translation = useAiInfo()?.translation
  if (!translation) return null
  const { languages, online, by } = translation

  const codes = [
    ...FIRST,
    ...Object.keys(languages).filter((c) => !FIRST.includes(c)),
  ]
  return (
    <div>
      <label
        className={css({
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.875rem',
          whiteSpace: 'nowrap',
        })}
        style={{ color: dark ? '#fff' : undefined }}
      >
        {t('label')}
        <select
          value={to in languages ? to : ''}
          onChange={(e) => {
            translationStore.to = e.target.value
          }}
          className={css({
            minHeight: '36px',
            maxWidth: '11rem',
            borderRadius: '99px',
            padding: '0 0.75rem',
            border: '1px solid',
            borderColor: 'greyscale.400',
            cursor: 'pointer',
            backgroundColor: 'white',
            color: 'black',
          })}
        >
          <option value="">{t('original')}</option>
          {codes.map((code) => (
            <option key={code} value={code}>
              {ownName(code, languages[code])}
            </option>
          ))}
        </select>
      </label>
      {online && (
        <span
          className={css({
            display: 'block',
            fontSize: '0.75rem',
            opacity: 0.8,
            padding: '0.25rem 0',
          })}
          style={{ color: dark ? '#fff' : undefined }}
        >
          {t('online', { by })}
        </span>
      )}
    </div>
  )
}
