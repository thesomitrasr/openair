// OpenAir Meet sends no usage data anywhere. The original reported to PostHog when an
// administrator set it up; that library is removed, and these keep its callers unchanged.
type Analytics = {
  capture: (event: string, props?: Record<string, unknown>) => void
  captureException: (error: Error, props?: Record<string, unknown>) => void
}

export const getPosthog = async (): Promise<Analytics | null> => null
