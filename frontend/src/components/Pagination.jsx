export default function Pagination({
  pagination,
  label = 'records',
  disabled = false,
  onChange,
}) {
  if (!pagination || !pagination.total) return null

  const {
    page,
    pages,
    per_page,
    total,
    has_prev,
    has_next,
  } = pagination

  const start = (page - 1) * per_page + 1
  const end = Math.min(page * per_page, total)

  return (
    <nav
      className="pagination-controls"
      aria-label={`${label} pagination`}
    >
      <span className="muted" role="status">
        {start}–{end} of {total} {label}
      </span>

      {pages > 1 && (
        <div className="pagination-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={disabled || !has_prev}
            onClick={() => onChange(page - 1)}
          >
            Previous
          </button>

          <span className="muted">
            Page {page} of {pages}
          </span>

          <button
            type="button"
            className="secondary-button"
            disabled={disabled || !has_next}
            onClick={() => onChange(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </nav>
  )
}
