export interface BootstrapStatus {
  configLoaded: boolean
  error: string | null
  fallbackAvailable: boolean
  fallbackRunning: boolean
  apiNeedsProxy: boolean
  proxyUrl: string | null
  apiBaseUrl: string | null
}
