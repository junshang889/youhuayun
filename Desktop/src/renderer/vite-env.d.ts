/// <reference types="vite/client" />

import type { ElectronAPI } from '@shared/types/electron-api'

declare global {
  interface Window {
    api: ElectronAPI
  }

  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        partition?: string
        allowpopups?: string | boolean
        webpreferences?: string
      }
    }
  }
}

export {}
