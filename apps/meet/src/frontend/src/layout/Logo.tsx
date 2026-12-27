import { css } from '@/styled-system/css'
import { APP_MAKER, APP_NAME } from '@/brand'

/** The green tile with the name next to it. */
export const Logo = () => (
  <span
    className={css({
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.75rem',
    })}
  >
    <img
      src="/assets/logo-tile.svg"
      alt=""
      className={css({ width: '40px', height: '40px' })}
    />
    <span className={css({ lineHeight: 1.15, whiteSpace: 'nowrap' })}>
      <b
        className={css({
          display: 'block',
          fontFamily: "'Space Grotesk', var(--fonts-sans)",
          fontSize: '1.125rem',
          letterSpacing: '-0.02em',
        })}
      >
        {APP_NAME}
      </b>
      <small className={css({ fontSize: '0.75rem', color: 'greyscale.700' })}>
        by {APP_MAKER}
      </small>
    </span>
  </span>
)
