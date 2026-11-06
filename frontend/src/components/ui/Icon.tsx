import type { SVGProps } from 'react'

export type IconName =
  | 'activity'
  | 'arrow-right'
  | 'bell'
  | 'camera'
  | 'check'
  | 'clipboard'
  | 'cloud-check'
  | 'cloud-offline'
  | 'file'
  | 'grid'
  | 'home'
  | 'plus'
  | 'plug-connected'
  | 'qr'
  | 'search'
  | 'settings'
  | 'shield'
  | 'sparkles'
  | 'user'

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName
  variant?: 'outline' | 'solid'
}

const solidPaths: Partial<Record<IconName, string>> = {
  file: 'M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 2v5h5Z',
  user: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM3 22v-1a9 9 0 0 1 18 0v1H3Z',
}

const paths: Record<IconName, string> = {
  activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
  'arrow-right': 'M5 12h14M12 5l7 7-7 7',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  camera: 'M14 4h-4L8 7H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2-3ZM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  check: 'm5 12 4 4L19 6',
  clipboard: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m-6 0a2 2 0 0 1 4 0m-5 8h6m-6 4h6',
  'cloud-check': 'M20 16.2A4.5 4.5 0 0 0 18 7.5h-1.2A6 6 0 0 0 5 9.2 4 4 0 0 0 6 17h5m2-2 2 2 4-4',
  'cloud-offline': 'M8 18H6a4 4 0 0 1-1-7.9A6 6 0 0 1 16.5 7M22 12a4.5 4.5 0 0 1-2.5 4M2 2l20 20',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 16h8m-8 4h8',
  grid: 'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z',
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z',
  plus: 'M12 5v14m-7-7h14',
  'plug-connected': 'M9 7V3m6 4V3m-8 4h10v4a5 5 0 0 1-5 5v0a5 5 0 0 1-5-5V7Zm5 9v5m-4 0h8',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14v2m-5 3h3m2 2h2v-4m-3-3h3',
  search: 'm21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.07-7.07-2.12 2.12M7.05 16.95l-2.12 2.12m14.14 0-2.12-2.12M7.05 7.05 4.93 4.93',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-11 2 2 4-4',
  sparkles: 'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 3l.7 1.3L7 5l-1.3.7L5 7l-.7-1.3L3 5l1.3-.7L5 3Z',
  user: 'M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
}

export function Icon({ name, variant = 'outline', ...props }: IconProps) {
  const isSolid = variant === 'solid' && solidPaths[name] !== undefined

  return (
    <svg
      aria-hidden="true"
      fill={isSolid ? 'currentColor' : 'none'}
      stroke={isSolid ? 'none' : 'currentColor'}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d={isSolid ? solidPaths[name] : paths[name]} />
    </svg>
  )
}
