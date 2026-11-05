import { Icon } from '../ui/Icon'

type MobileBrandProps = {
  cameraOverlay?: boolean
}

export function MobileBrand({ cameraOverlay = false }: MobileBrandProps) {
  return (
    <a
      aria-label="VISTA home"
      className={cameraOverlay ? 'mobile-camera-brand' : 'mobile-app-brand'}
      href="/"
    >
      <span className="brand-mark">
        <Icon className="size-[22px]" name="shield" />
        <span>VISTA</span>
      </span>
    </a>
  )
}
