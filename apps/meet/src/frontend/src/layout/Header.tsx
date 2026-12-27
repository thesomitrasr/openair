import { Link } from 'wouter'
import { css } from '@/styled-system/css'
import { HStack, Stack } from '@/styled-system/jsx'
import { useTranslation } from 'react-i18next'
import { Button, Text } from '@/primitives'
import { SettingsButton } from '@/features/settings'
import { SupportButton } from '@/features/support/components/SupportButton'
import { useUser } from '@/features/auth/api/useUser'
import { useMatchesRoute } from '@/navigation/useMatchesRoute'
import { FeedbackBanner } from '@/components/FeedbackBanner'
import { Menu } from '@/primitives/Menu'
import { MenuList } from '@/primitives/MenuList'
import { LoginButton } from '@/components/LoginButton'
import { VisualOnlyTooltip } from '@/primitives/VisualOnlyTooltip'

import { useLoginHint } from '@/hooks/useLoginHint'
import { logout } from '@/features/auth/utils/logout'
import { useMemo } from 'react'
import { Logo } from './Logo'

const LoginHint = () => {
  const { t } = useTranslation()
  const { isVisible, closeLoginHint } = useLoginHint()
  if (!isVisible) return null
  return (
    <div
      className={css({
        position: 'absolute',
        top: 'calc(100% + 12px)',
        right: 0,
        zIndex: '100',
        outline: 'none',
        padding: '1.25rem',
        width: 'max-content',
        maxWidth: 'min(350px, calc(100vw - 2rem))',
        boxShadow: '0 2px 5px rgba(0 0 0 / 0.1)',
        borderRadius: '1rem',
        backgroundColor: 'primary.200',
        _after: {
          content: '""',
          position: 'absolute',
          top: '-10px',
          right: '1.5rem',
          borderWidth: '0 10px 10px 10px',
          borderStyle: 'solid',
          borderColor: 'transparent transparent #DDF1E8 transparent',
        },
      })}
    >
      <Text variant="h3" margin={false} bold>
        {t('loginHint.title')}
      </Text>
      <Text variant="paragraph" margin={false}>
        {t('loginHint.body')}
      </Text>
      <Button
        aria-label={t('loginHint.button.ariaLabel')}
        size="sm"
        className={css({
          marginLeft: 'auto',
        })}
        onPress={() => closeLoginHint()}
      >
        {t('loginHint.button.label')}
      </Button>
    </div>
  )
}

const HIDE_LOGIN_PARAM = 'hideLogin'

const isLoginButtonHidden = () => {
  if (typeof window === 'undefined') return false
  const value = new URLSearchParams(window.location.search).get(
    HIDE_LOGIN_PARAM
  )
  return value === 'true'
}

export const Header = () => {
  const { t } = useTranslation()
  const isHome = useMatchesRoute('home')
  const isSignIn = useMatchesRoute('signIn')
  const isRoom = useMatchesRoute('room')
  const { user, isLoggedIn } = useUser()

  const loginButtonDisabledByUrl = useMemo(() => isLoginButtonHidden(), [])

  const userLabel = user?.full_name || user?.email
  const loggedInTooltip = t('loggedInUserTooltip')
  const loggedInAriaLabel = userLabel
    ? `${loggedInTooltip} ${userLabel}`
    : loggedInTooltip

  return (
    <>
      <FeedbackBanner />
      <div
        className={`oa-float ${css({
          position: 'sticky',
          top: '10px',
          zIndex: 50,
          margin: '10px 14px',
          padding: '4px 14px 4px 8px',
          flexShrink: 0,
        })}`}
      >
        <HStack gap={0} justify="space-between" alignItems="center">
          <header>
            <Stack gap={2.25} direction="row" align="center">
              <Link
                className={css({
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.375rem 0.5rem',
                  borderRadius: '1.5rem',
                })}
                onClick={(event) => {
                  if (
                    isRoom &&
                    !window.confirm(t('leaveRoomPrompt', { ns: 'rooms' }))
                  ) {
                    event.preventDefault()
                  }
                }}
                to="/"
              >
                <Logo />
              </Link>
            </Stack>
          </header>
          <div>
            <Stack gap={1} direction="row" align="center">
              <SupportButton />
              {isLoggedIn === false &&
                !isHome &&
                !isSignIn &&
                !loginButtonDisabledByUrl && (
                  <>
                    <div
                      className={css({
                        position: 'relative',
                        display: { base: 'none', xsm: 'block' },
                      })}
                    >
                      <LoginButton />
                      <LoginHint />
                    </div>
                  </>
                )}
              {!!user && (
                <Menu>
                  <Button size="sm" variant="secondaryText">
                    <VisualOnlyTooltip
                      tooltip={loggedInTooltip}
                      ariaLabel={loggedInAriaLabel}
                      tooltipPosition="bottom"
                    >
                      <span
                        className={css({
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '350px',
                          display: { base: 'none', xsm: 'block' },
                        })}
                      >
                        {user?.full_name || user?.email}
                      </span>
                    </VisualOnlyTooltip>
                  </Button>
                  <MenuList
                    variant={'light'}
                    items={[{ value: 'logout', label: t('logout') }]}
                    onAction={(value) => {
                      if (value === 'logout') {
                        logout()
                      }
                    }}
                  />
                </Menu>
              )}
              <SettingsButton />
            </Stack>
          </div>
        </HStack>
      </div>
    </>
  )
}
