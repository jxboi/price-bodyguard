/** The top of every screen that the user can go back from. */
export function BackBar({ onBack }: { onBack: () => void }) {
  return (
    <header className="top-bar">
      <button className="back" type="button" aria-label="Back" onClick={onBack}>
        <BackIcon />
      </button>
      <span className="chip">Sample prices</span>
    </header>
  )
}

function BackIcon() {
  return (
    <svg className="back-icon" viewBox="0 0 12 20" aria-hidden="true">
      <path
        d="M10 2 2 10l8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
