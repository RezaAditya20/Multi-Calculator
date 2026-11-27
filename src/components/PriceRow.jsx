import { formatPerMl, formatWhole, sanitizeDecimal } from "../lib/format.js";

export default function PriceRow({
  row,
  index,
  perMl,
  isBest,
  overPct,
  showCompare,
  onChange,
  onRemove,
  onAdd,
  onBlur,
}) {
  const badge = showCompare
    ? isBest
      ? { tone: "green", text: "Termurah" }
      : overPct !== null
        ? { tone: "red", text: `+${overPct}%` }
        : null
    : null;

  return (
    <tr className={isBest ? "is-best" : ""} onBlur={onBlur}>
      <td className="cell-index">
        <span className="row-index">{index + 1}</span>
      </td>

      <td className="cell-price">
        <span className="input-shell">
          <span className="affix affix-start">Rp</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="10.000"
            aria-label={`Harga item ${index + 1}`}
            value={row.price}
            onChange={(event) =>
              onChange("price", formatWhole(event.target.value))
            }
          />
        </span>
      </td>

      <td className="cell-ml">
        <span className="input-shell">
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="100"
            aria-label={`Ukuran item ${index + 1}`}
            value={row.ml}
            onChange={(event) =>
              onChange("ml", sanitizeDecimal(event.target.value))
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAdd();
              }
            }}
          />
          <span className="affix affix-end">ml</span>
        </span>
      </td>

      <td className="cell-result">
        <span className="result" aria-live="polite">
          <span className="result-value">
            {perMl === null ? "—" : `Rp ${formatPerMl(perMl)}`}
          </span>
          <span className="result-unit">/ml</span>
        </span>
        {badge ? (
          <span className={`badge badge-${badge.tone}`}>{badge.text}</span>
        ) : null}
      </td>

      <td className="cell-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={onRemove}
          aria-label={`Hapus item ${index + 1}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </td>
    </tr>
  );
}
