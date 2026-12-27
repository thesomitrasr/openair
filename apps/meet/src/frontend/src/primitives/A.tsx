import { Link, type LinkProps } from 'react-aria-components'
import { cva, type RecipeVariantProps } from '@/styled-system/css'

const link = cva({
  base: {
    textDecoration: 'underline',
    textUnderlineOffset: '2',
    cursor: 'pointer',
    borderRadius: 2,
    transition: 'all 0.2s',
    '&[data-hovered]': {
      textDecorationThickness: '2px',
    },
    '&[data-pressed]': {
      textDecoration: 'underline',
    },
  },
  variants: {
    size: {
      sm: {
        textStyle: 'sm',
      },
    },
    externalIcon: {
      true: {
        _after: {
          content: '"↗"',
          paddingLeft: '.25rem',
        },
      },
    },
    underline: {
      false: {
        textDecoration: 'none',
      },
    },
    color: {
      primary: {
        color: 'primary.600',
      },
      note: {
        color: 'default.subtle-text',
      },
    },
  },
})

export type AProps = LinkProps & RecipeVariantProps<typeof link>

/**
 * anchor component styled with underline. Used mostly for external links. Use Link for internal links
 */
export const A = ({
  size,
  externalIcon,
  underline,
  color,
  ...props
}: AProps) => {
  return (
    <Link
      {...props}
      className={link({
        size,
        externalIcon,
        underline,
        color,
      })}
    />
  )
}
