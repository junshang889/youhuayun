import type { ReactNode } from 'react'

interface NexusLayoutProps {
  topLeft: ReactNode
  topRight: ReactNode
  bottomLeft: ReactNode
  bottomRight: ReactNode
}

export function NexusLayout({ topLeft, topRight, bottomLeft, bottomRight }: NexusLayoutProps) {
  return (
    <div className="nexus-grid">
      <section className="nexus-widget widget-map">{topLeft}</section>
      <section className="nexus-widget widget-list">{topRight}</section>
      <section className="nexus-widget widget-conn">{bottomLeft}</section>
      <section className="nexus-widget widget-speed">{bottomRight}</section>
    </div>
  )
}

interface WidgetHeaderProps {
  title: string
  action?: ReactNode
}

export function WidgetHeader({ title, action }: WidgetHeaderProps) {
  return (
    <div className="widget-header">
      <h3 className="widget-title">{title}</h3>
      {action}
    </div>
  )
}
