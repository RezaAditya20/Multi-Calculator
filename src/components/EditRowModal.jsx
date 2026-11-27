import { useEffect, useRef, useState } from "react";
import {
  formatPerMl,
  formatWhole,
  pricePerMl,
  sanitizeDecimal,
} from "../lib/format.js";

export default function EditRowModal({ row, index, onSave, onClose }) {
  const [price, setPrice] = useState(row.price);
  const [ml, setMl] = useState(row.ml);
  const priceRef = useRef(null);
  const perMl = pricePerMl(price, ml);

  useEffect(() => {
    priceRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave(price, ml);
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-row-title"
      >
        <div className="modal-head">
          <h2 id="edit-row-title">
            Edit item <span className="modal-index">#{index}</span>
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <label className="modal-field">
            <span className="modal-label">Harga</span>
            <span className="input-shell">
              <span className="affix affix-start">Rp</span>
              <input
                ref={priceRef}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="10.000"
                value={price}
                onChange={(event) =>
                  setPrice(formatWhole(event.target.value))
                }
              />
            </span>
          </label>

          <label className="modal-field">
            <span className="modal-label">Ukuran</span>
            <span className="input-shell">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="100"
                value={ml}
                onChange={(event) => setMl(sanitizeDecimal(event.target.value))}
              />
              <span className="affix affix-end">ml</span>
            </span>
          </label>

          <p className="modal-preview">
            {perMl === null ? (
              "Isi harga dan ukuran untuk melihat hasil."
            ) : (
              <>
                Rp {formatPerMl(perMl)}
                <span className="summary-unit">/ml</span>
              </>
            )}
          </p>

          <div className="modal-actions">
            <button type="button" className="ghost-btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="primary-btn">
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
