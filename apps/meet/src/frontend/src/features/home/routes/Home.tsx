import { useTranslation } from 'react-i18next'
import { DialogTrigger } from 'react-aria-components'
import { Button } from '@/primitives'
import { Screen } from '@/layout/Screen'
import { UserAware } from '@/features/auth/components/UserAware'
import { useUser } from '@/features/auth/api/useUser'
import { JoinMeetingDialog } from '../components/JoinMeetingDialog'
import { CreateMeetingMenu } from '../components/CreateMeetingMenu'
import { CreateUnregisteredMeetingButton } from '../components/CreateUnregisteredMeetingButton'
import { useEffect, useState } from 'react'
import { RiLink, RiMagicLine, RiServerLine } from '@remixicon/react'

import { css } from '@/styled-system/css'
import { useConfig } from '@/api/useConfig'
import { LoginButton } from '@/components/LoginButton'
import { LoadingScreen } from '@/components/LoadingScreen'
import { captureEvent } from '@/features/analytics/telemetry'

const point = css({
  display: 'flex',
  gap: '0.875rem',
  padding: '1.125rem 1.25rem',
  alignItems: 'flex-start',
})

const Points = () => {
  const { t } = useTranslation('home', { keyPrefix: 'points' })
  return (
    <ul
      className={css({
        display: 'grid',
        gap: '0.875rem',
        gridTemplateColumns: { base: '1fr', md: 'repeat(3, 1fr)' },
        marginTop: '1.25rem',
      })}
    >
      {(
        [
          ['link', RiLink],
          ['yours', RiServerLine],
          ['openair', RiMagicLine],
        ] as const
      ).map(([key, Icon]) => (
        <li key={key} className={`oa-glass ${point}`}>
          <Icon
            size={24}
            aria-hidden="true"
            className={css({ color: 'primary.600', flexShrink: 0 })}
          />
          <div>
            <h2 className={css({ fontWeight: 600, fontSize: '1.0625rem' })}>
              {t(`${key}.title`)}
            </h2>
            <p className={css({ color: 'greyscale.700' })}>
              {t(`${key}.body`)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

const Home = () => {
  const { t } = useTranslation('home')
  const { isLoggedIn } = useUser()

  const [redirectFailed, setRedirectFailed] = useState(false)
  const { data } = useConfig()

  useEffect(() => {
    const checkSiteAndRedirect = async () => {
      if (!data?.external_home_url) return
      if (isLoggedIn === false) {
        try {
          await fetch(data.external_home_url, {
            method: 'HEAD', // Use HEAD to avoid downloading the full page
            mode: 'no-cors', // Needed for cross-origin requests
          })
          window.location.replace(data.external_home_url)
        } catch (error) {
          setRedirectFailed(true)
          captureEvent('external-home-unreachable', {
            error_name: error instanceof Error ? error.name : 'Unknown',
            error_message:
              error instanceof Error ? error.message : String(error),
          })
        }
      }
    }

    checkSiteAndRedirect()
  }, [isLoggedIn, data])

  if (data?.external_home_url && isLoggedIn == false && !redirectFailed) {
    return <LoadingScreen header={false} footer={false} delay={0} />
  }

  return (
    <UserAware>
      <Screen>
        <div
          className={css({
            width: '100%',
            maxWidth: '64rem',
            margin: 'auto',
            padding: { base: '1rem 14px', md: '2rem 14px' },
          })}
        >
          <section
            className={`oa-glass ${css({
              padding: { base: '1.75rem 1.25rem', md: '3.5rem 3rem' },
            })}`}
          >
            <h1
              className={css({
                fontWeight: 600,
                fontSize: { base: '2.125rem', md: '3.25rem' },
                lineHeight: 1.08,
                textWrap: 'balance',
                maxWidth: '18ch',
              })}
            >
              {t('heading')}
            </h1>
            <p
              className={css({
                margin: '1rem 0 1.75rem',
                fontSize: '1.125rem',
                color: 'greyscale.700',
                maxWidth: '34rem',
                textWrap: 'pretty',
              })}
            >
              {t('intro')}
            </p>
            <div
              className={css({
                display: 'flex',
                gap: '0.75rem',
                flexWrap: 'wrap',
                '& > *': { flex: { base: '1 1 100%', xsm: '0 0 auto' } },
              })}
            >
              {isLoggedIn ? (
                <CreateMeetingMenu />
              ) : (
                <>
                  {data?.allow_unregistered_rooms && (
                    <CreateUnregisteredMeetingButton />
                  )}
                  <LoginButton
                    variant={
                      data?.allow_unregistered_rooms ? 'secondary' : 'primary'
                    }
                  />
                </>
              )}
              <DialogTrigger>
                <Button variant="secondary">{t('joinMeeting')}</Button>
                <JoinMeetingDialog />
              </DialogTrigger>
            </div>
          </section>
          <Points />
        </div>
      </Screen>
    </UserAware>
  )
}

export default Home
