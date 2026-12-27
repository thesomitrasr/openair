import { Screen } from '@/layout/Screen'
import { A, H, P } from '@/primitives'
import { css } from '@/styled-system/css'
import { useTranslation } from 'react-i18next'
import { APP_MAKER, APP_NAME, BASED_ON } from '@/brand'
import meetLicense from '../../../../../LICENSE.md?raw'

const card = css({
  width: '100%',
  maxWidth: '44rem',
  margin: '1rem auto',
  padding: { base: '1.25rem', sm: '2rem' },
})

/** Who made what. The licenses ask us to keep these notices with the app. */
const About = () => {
  const { t } = useTranslation('global', { keyPrefix: 'about' })
  return (
    <Screen>
      <div className={css({ padding: '0 1rem' })}>
        <div className={`oa-glass ${card}`}>
          <H lvl={1}>{t('title')}</H>
          <P>{t('maker', { app: APP_NAME, maker: APP_MAKER })}</P>
          <P>
            {t('basedOn', { app: APP_NAME, name: BASED_ON.name })}{' '}
            <A href={BASED_ON.url} externalIcon>
              {BASED_ON.name}
            </A>
          </P>
          <P>{t('engine')}</P>
          <P>{t('icons')}</P>
          <P last>
            <A href="/third-party-licenses.txt" target="_blank">
              {t('all')}
            </A>
          </P>
        </div>
        <div className={`oa-glass ${card}`}>
          <H lvl={2}>{t('license', { name: BASED_ON.name })}</H>
          <pre
            className={css({
              whiteSpace: 'pre-wrap',
              fontSize: '0.8rem',
              fontFamily: 'sans',
            })}
          >
            {meetLicense}
          </pre>
        </div>
      </div>
    </Screen>
  )
}

export default About
