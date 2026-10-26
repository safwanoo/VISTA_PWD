import type { ReactNode } from 'react'

type PageHeaderProps = {
  action?: ReactNode
  description: string
  eyebrow?: string
  title: string
}

export function PageHeader({ action, description, eyebrow = 'VISTA WORKSPACE', title }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-[30px]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  )
}
