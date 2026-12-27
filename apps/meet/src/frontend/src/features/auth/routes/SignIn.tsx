import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Screen } from '@/layout/Screen'
import { Field, Form, H, P } from '@/primitives'
import { css } from '@/styled-system/css'
import { fetchApi } from '@/api/fetchApi'
import { ApiError } from '@/api/ApiError'
import { APP_NAME } from '@/brand'

const PATH = '/openair/sign-in/'

/** Only a page of this site may follow the sign-in. */
const returnTo = () => {
  const wanted = new URLSearchParams(window.location.search).get('returnTo')
  try {
    const url = new URL(wanted ?? '/', window.location.origin)
    if (url.origin === window.location.origin && url.pathname !== '/sign-in')
      return url.href
  } catch {
    /* not an address */
  }
  return '/'
}

/** The desktop app opens this page with the setup code of its own server behind the #. */
const setupCode = () =>
  new URLSearchParams(window.location.hash.slice(1)).get('setup') ?? ''

const errorKey = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'other'
  if (error.statusCode === 429) return 'slowDown'
  const body = error.body as Record<string, unknown> | undefined
  if (['wrong', 'code', 'taken'].includes(String(body?.detail)))
    return String(body?.detail)
  if (error.statusCode === 400) return 'check'
  return 'other'
}

const SignIn = () => {
  const { t } = useTranslation('global', { keyPrefix: 'signIn' })
  const [isFirst, setIsFirst] = useState<boolean | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchApi<{ needs_first_person: boolean }>(PATH)
      .then((data) => setIsFirst(data.needs_first_person))
      .catch(() => {
        setIsFirst(false)
        setError('other')
      })
  }, [])

  const submit = async (data: Record<string, FormDataEntryValue>) => {
    setError('')
    try {
      await fetchApi(isFirst ? '/openair/first-person/' : PATH, {
        method: 'POST',
        body: JSON.stringify(data),
      })
      window.location.href = returnTo()
    } catch (e) {
      setError(errorKey(e))
    }
  }

  if (isFirst === null) return <Screen>{null}</Screen>

  return (
    <Screen>
      <div
        className={`oa-glass ${css({
          width: 'calc(100% - 2rem)',
          maxWidth: '26rem',
          margin: 'auto',
          padding: { base: '1.25rem', sm: '2rem' },
        })}`}
      >
        <H lvl={1}>{t(isFirst ? 'firstTitle' : 'title')}</H>
        <P>{t(isFirst ? 'firstIntro' : 'intro', { app: APP_NAME })}</P>
        <Form
          onSubmit={submit}
          submitLabel={t(isFirst ? 'firstSubmit' : 'submit')}
        >
          {isFirst && (
            <>
              <Field
                type="text"
                name="code"
                defaultValue={setupCode()}
                isRequired
                autoComplete="off"
                label={t('code')}
              />
              <Field
                type="text"
                name="name"
                isRequired
                maxLength={100}
                autoComplete="name"
                label={t('name')}
              />
            </>
          )}
          <Field
            type="text"
            inputMode="email"
            name="email"
            isRequired
            autoComplete="username"
            label={t('email')}
          />
          <Field
            type="password"
            name="password"
            isRequired
            minLength={isFirst ? 10 : undefined}
            autoComplete={isFirst ? 'new-password' : 'current-password'}
            label={t('password')}
            description={isFirst ? t('passwordHint') : undefined}
          />
        </Form>
        <p
          role="alert"
          className={css({ fontWeight: 600, marginTop: error ? '1rem' : 0 })}
        >
          {error && `⚠ ${t(`errors.${error}`)}`}
        </p>
      </div>
    </Screen>
  )
}

export default SignIn
