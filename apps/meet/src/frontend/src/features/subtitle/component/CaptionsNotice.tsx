import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RiClosedCaptioningLine } from '@remixicon/react'
import { css } from '@/styled-system/css'
import { getParticipantName } from '@/features/rooms/utils/getParticipantName'
import { useSidePanel } from '@/features/rooms/livekit/hooks/useSidePanel'
import { useAiInfo } from '@/features/translation/useAiInfo'
import { useCaptionUsers } from '../hooks/useCaptionUsers'

const OPEN_MS = 12_000

/**
 * Tells everyone in the call, also those without captions, that their speech is being
 * turned into text and by whom. It opens by itself, then stays as a small sign.
 */
export const CaptionsNotice = () => {
  const { t } = useTranslation('rooms', { keyPrefix: 'captionsNotice' })
  const users = useCaptionUsers()
  const on = users.length > 0
  const info = useAiInfo()
  const [open, setOpen] = useState(false)
  // On a phone the chat covers the call, and nothing is left to put a sign on
  const covered = useSidePanel().isSidePanelOpen && window.innerWidth < 560

  useEffect(() => {
    setOpen(on)
    if (!on) return
    const timer = setTimeout(() => setOpen(false), OPEN_MS)
    return () => clearTimeout(timer)
  }, [on])

  if (!on || covered) return null
  const names = users.map((p) => (p.isLocal ? t('you') : getParticipantName(p)))
  const who =
    names.length > 2
      ? t('andMore', { name: names[0], count: names.length - 1 })
      : names.join(t('and'))
  const by = info?.captions.online ? info.captions.by : ''
  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      aria-expanded={open}
      className={css({
        position: 'absolute',
        top: '0.5rem',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 5,
        display: 'flex',
        alignItems: 'center',
        gap: '0.6rem',
        width: 'max-content',
        maxWidth: 'min(34rem, calc(100% - 1rem))',
        minHeight: '36px',
        padding: '0.4rem 0.9rem',
        borderRadius: '20px',
        textAlign: 'left',
        fontSize: '0.875rem',
        lineHeight: 1.35,
        cursor: 'pointer',
        color: 'white',
        backgroundColor: 'rgba(6, 35, 27, 0.92)',
        boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.25)',
      })}
    >
      <RiClosedCaptioningLine size={20} style={{ flex: 'none' }} />
      <span role="status">
        <b>{t('on')}</b>
        {open && (
          <>
            {' '}
            {by ? t('online', { by }) : t('own')} {t('who', { who })}
          </>
        )}
      </span>
    </button>
  )
}
