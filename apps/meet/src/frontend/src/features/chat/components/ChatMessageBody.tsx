import { ChatRow } from '@/stores/chat'
import React, { useMemo } from 'react'
import { formatChatMessageLinks } from '../utils'
import { css } from '@/styled-system/css'
import { Text } from '@/primitives'
import { useTranslated } from '@/features/translation/useTranslation'

type ChatMessageBodyProps = Pick<ChatRow, 'message' | 'isLocal'>

export const ChatMessageBody = React.memo(
  ({ message, isLocal }: ChatMessageBodyProps) => {
    const [translated] = useTranslated([message], !isLocal)
    const changed = !!translated && translated !== message
    const shown = changed ? translated : message
    const formattedMessage = useMemo(() => {
      return formatChatMessageLinks(shown)
    }, [shown])

    return (
      <Text
        variant="sm"
        margin={false}
        className={css({
          whiteSpace: 'pre-wrap',
          '& .lk-chat-link': {
            color: 'blue',
            textDecoration: 'underline',
          },
        })}
      >
        {formattedMessage}
        {changed && (
          <span
            className={css({
              display: 'block',
              fontSize: '0.8125rem',
              color: 'greyscale.600',
            })}
          >
            {message}
          </span>
        )}
      </Text>
    )
  }
)

ChatMessageBody.displayName = 'ChatMessageBody'
