export function DuckControls({ automatic, setAutomatic, hide }: {
  automatic: boolean
  setAutomatic: (value: boolean) => void
  hide: () => void
}) {
  return (
    <details className="duck-settings">
      <summary className="duck-icon-button" aria-label="Options du compagnon" title="Options du compagnon">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </summary>
      <div className="duck-options">
        <label><input type="checkbox" checked={automatic} onChange={(event) => setAutomatic(event.target.checked)} />
          Dialogues automatiques</label>
        <button className="duck-text-button" type="button" onClick={hide}>Masquer le canard</button>
      </div>
    </details>
  )
}
