import { formatPerMl } from "../lib/format.js";

export default function PriceRow({
  row,
  index,
  perMl,
  isBest,
  onEdit,
  onRemove,
}) {
  return (
    <tr className={isBest ? "is-best" : ""} style={{ "--i": index }}>
      <td className="cell-index">
        <span className="row-index">{index + 1}</span>
      </td>

      <td className="cell-price">
        <span className={`cell-text${row.price ? "" : " is-empty"}`}>
          {row.price ? `Rp ${row.price}` : "—"}
        </span>
      </td>

      <td className="cell-ml">
        <span className={`cell-text${row.ml ? "" : " is-empty"}`}>
          {row.ml ? `${row.ml} ml` : "—"}
        </span>
      </td>

      <td className="cell-result">
        <span
          className={`cell-text${perMl === null ? " is-empty" : ""}`}
          aria-live="polite"
        >
          {perMl === null ? (
            "—"
          ) : (
            <>
              Rp {formatPerMl(perMl)}
              <span className="cell-unit">/ml</span>
            </>
          )}
        </span>
      </td>

      <td className="cell-actions">
        <span className="row-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onEdit}
            aria-label={`Edit item ${index + 1}`}
            title="Edit"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" />
              <path d="M13.5 6.5l4 4" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn is-danger"
            onClick={onRemove}
            aria-label={`Hapus item ${index + 1}`}
            title="Hapus"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
            </svg>
          </button>
        </span>
      </td>
    </tr>
  );
}
