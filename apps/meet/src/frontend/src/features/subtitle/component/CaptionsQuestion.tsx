import { useTranslation } from 'react-i18next'
import { useSnapshot } from 'valtio'
import { Button, Dialog, P } from '@/primitives'
import { HStack } from '@/styled-system/jsx'
import { useAiInfo } from '@/features/translation/useAiInfo'
import { captionsStore } from '../store'
import { useSubtitles } from '../hooks/useSubtitles'

/** The first to turn captions on decides for everyone's speech, so it says where that goes. */
export const CaptionsQuestion = () => {
  const { t } = useTranslation('rooms', { keyPrefix: 'captionsQuestion' })
  const { asking } = useSnapshot(captionsStore)
  const { toggleSubtitles } = useSubtitles()
  const by = useAiInfo()?.captions.by
  const close = () => {
    captionsStore.asking = false
  }
  return (
    <Dialog
      isOpen={asking}
      onOpenChange={(open) => !open && close()}
      role="alertdialog"
      type="alert"
      title={t('title')}
    >
      <P>{t('text', { by })}</P>
      <HStack gap={1}>
        <Button
          variant="primary"
          size="sm"
          onPress={() => {
            close()
            void toggleSubtitles()
          }}
        >
          {t('yes')}
        </Button>
        <Button variant="secondaryText" size="sm" onPress={close}>
          {t('no')}
        </Button>
      </HStack>
    </Dialog>
  )
}
