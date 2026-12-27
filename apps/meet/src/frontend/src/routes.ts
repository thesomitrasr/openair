import { flexibleRoomIdPattern } from '@/features/rooms'
import { ComponentType, lazy, LazyExoticComponent } from 'react'

const HomeRoute = lazy(() => import('@/features/home/routes/Home'))
const RecordingDownloadRoute = lazy(
  () => import('@/features/recording/routes/RecordingDownload')
)
const CreatePopup = lazy(() => import('@/features/sdk/routes/CreatePopup'))
const CreateMeetingButton = lazy(
  () => import('@/features/sdk/routes/CreateMeetingButton')
)
const SettingsPopup = lazy(() => import('@/features/sdk/routes/SettingsPopup'))
const AboutRoute = lazy(() => import('@/features/about/About'))
const SignInRoute = lazy(() => import('@/features/auth/routes/SignIn'))
const RoomRoute = lazy(() => import('@/features/rooms/routes/Room'))
const FeedbackRoute = lazy(() => import('@/features/rooms/routes/Feedback'))
const ConnectionTestRoute = lazy(
  () => import('@/features/diagnostics/routes/ConnectionTest')
)

const roomIdRegex = new RegExp(`^[/](?<roomId>${flexibleRoomIdPattern})$`)

export const routes: Record<
  | 'home'
  | 'room'
  | 'feedback'
  | 'connectionTest'
  | 'about'
  | 'signIn'
  | 'sdkCreatePopup'
  | 'sdkCreateButton'
  | 'sdkSettingsPopup'
  | 'recordingDownload',
  {
    name: RouteName
    path: RegExp | string
    Component: LazyExoticComponent<ComponentType>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    to?: (...args: any[]) => string | URL
  }
> = {
  home: {
    name: 'home',
    path: '/',
    Component: HomeRoute,
  },
  room: {
    name: 'room',
    to: (roomId: string) => `/${roomId.trim()}`,
    path: roomIdRegex,
    Component: RoomRoute,
  },
  feedback: {
    name: 'feedback',
    path: '/feedback',
    Component: FeedbackRoute,
  },
  connectionTest: {
    name: 'connectionTest',
    path: '/test-connection',
    Component: ConnectionTestRoute,
  },
  about: {
    name: 'about',
    path: '/about',
    Component: AboutRoute,
  },
  signIn: {
    name: 'signIn',
    path: '/sign-in',
    Component: SignInRoute,
  },
  sdkCreatePopup: {
    name: 'sdkCreatePopup',
    path: '/sdk/create-popup',
    Component: CreatePopup,
  },
  sdkCreateButton: {
    name: 'sdkCreateButton',
    path: '/sdk/create-button',
    Component: CreateMeetingButton,
  },
  sdkSettingsPopup: {
    name: 'sdkSettingsPopup',
    path: '/sdk/settings-popup',
    Component: SettingsPopup,
  },
  recordingDownload: {
    name: 'recordingDownload',
    path: /^\/recording\/(?<recordingId>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/,
    to: (recordingId: string) => `/recording/${recordingId.trim()}`,
    Component: RecordingDownloadRoute,
  },
}

export type RouteName = keyof typeof routes
