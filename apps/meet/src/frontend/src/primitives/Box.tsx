import { cva } from '@/styled-system/css'
import { styled } from '@/styled-system/jsx'

const box = cva({
  base: {
    position: 'relative',
    gap: 'gutter',
    borderRadius: 8,
    padding: 'boxPadding',
    flex: 1,
  },
  variants: {
    type: {
      screen: {
        margin: 'auto',
        width: '38rem',
        maxWidth: '100%',
        textAlign: 'center',
        borderColor: 'transparent',
        paddingY: 0,
      },
      popover: {
        padding: 'boxPadding.xs',
        minWidth: '10rem',
        boxShadow: '0 8px 20px #0000001a',
      },
      dialog: {
        width: '30rem',
        maxWidth: '100%',
      },
      alert: {
        width: '24rem',
        maxWidth: '100%',
      },
    },
    variant: {
      light: {
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'rgba(255, 255, 255, 0.9)',
        backgroundColor: 'rgba(255, 255, 255, 0.97)',
        backdropFilter: 'blur(22px) saturate(1.5)',
        boxShadow: '0 12px 34px -12px rgba(0, 40, 28, 0.45)',
        color: 'box.text',
      },
      subtle: {
        color: 'default.subtle-text',
        backgroundColor: 'default.subtle',
      },
      control: {
        border: '1px solid {colors.control.border}',
        backgroundColor: 'box.bg',
        color: 'control.text',
      },
      dark: {
        backgroundColor: 'rgba(14, 38, 32, 0.92)',
        backdropFilter: 'blur(22px) saturate(1.5)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 12px 34px -12px rgba(0, 0, 0, 0.6)',
      },
    },
    size: {
      default: {
        padding: 'boxPadding',
      },
      sm: {
        padding: 'boxPadding.sm',
      },
    },
  },
  defaultVariants: {
    variant: 'light',
    size: 'default',
  },
})

export const Box = styled('div', box)
