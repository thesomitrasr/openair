import { useTranslation } from 'react-i18next'
import { RiClosedCaptioningLine } from '@remixicon/react'
import { ToggleButton, type ToggleButtonProps } from '@/primitives/ToggleButton'
import { useAiInfo } from '@/features/translation/useAiInfo'
import { captionsStore } from '@/features/subtitle/store'
import { useCaptionUsers } from '@/features/subtitle/hooks/useCaptionUsers'
import { css } from '@/styled-system/css'
import { useSubtitles } from '@/features/subtitle/hooks/useSubtitles'
import { useAreSubtitlesAvailable } from '@/features/subtitle/hooks/useAreSubtitlesAvailable'

export const SubtitlesToggle = ({
  onPress,
  variant = 'primaryDark',
  ...props
}: Partial<ToggleButtonProps>) => {
  const { t } = useTranslation('rooms', { keyPrefix: 'controls.subtitles' })
  const { areSubtitlesOpen, toggleSubtitles, areSubtitlesPending } =
    useSubtitles()
  const tooltipLabel = areSubtitlesOpen ? 'open' : 'closed'
  const areSubtitlesAvailable = useAreSubtitlesAvailable()

  const online = useAiInfo()?.captions.online
  const alreadyOn = useCaptionUsers().length > 0

  if (!areSubtitlesAvailable) return null

  const press: ToggleButtonProps['onPress'] = (e) => {
    onPress?.(e)
    if (!areSubtitlesOpen && !alreadyOn && online) captionsStore.asking = true
    else void toggleSubtitles()
  }

  return (
    <div
      className={css({
        position: 'relative',
        display: 'inline-block',
      })}
    >
      <ToggleButton
        square
        variant={variant}
        aria-label={t(tooltipLabel)}
        tooltip={t(tooltipLabel)}
        isSelected={areSubtitlesOpen}
        isDisabled={areSubtitlesPending}
        onPress={press}
        {...props}
        data-attr={`controls-subtitles-${tooltipLabel}`}
      >
        <RiClosedCaptioningLine />
      </ToggleButton>
    </div>
  )
}
