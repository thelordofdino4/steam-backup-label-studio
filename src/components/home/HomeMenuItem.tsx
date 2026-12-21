type HomeMenuItemProps = {
  icon: string
  title: string
  description: string
  status: string
  onClick: () => void
  elementId?: string
  smokeId?: string
}

export function HomeMenuItem({
  icon,
  title,
  description,
  status,
  onClick,
  elementId,
  smokeId,
}: HomeMenuItemProps) {
  return (
    <button
      className="home-menu-card"
      id={elementId}
      type="button"
      data-smoke-id={smokeId}
      onClick={onClick}
    >
      <span className="home-menu-card-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="home-menu-card-copy">
        <span className="home-menu-card-title">{title}</span>
        <span className="home-menu-card-description">{description}</span>
        <span className="home-menu-card-status">{status}</span>
      </span>
    </button>
  )
}
