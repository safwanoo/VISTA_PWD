import type { ReactNode } from 'react'

type PageHeaderProps = {
  action?: ReactNode
  description: string
  eyebrow?: string
  title: string
}

export function PageHeader({ action, description, title }: PageHeaderProps) {
  return (
    <div className="page-heading">
      <div className="min-w-0">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}
