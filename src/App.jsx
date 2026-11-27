import { useCallback, useEffect, useMemo, useState } from "react";
import EditRowModal from "./components/EditRowModal.jsx";
import PriceRow from "./components/PriceRow.jsx";
import {
  formatPerMl,
  parseMl,
  pricePerMl,
  sanitizeDecimal,
} from "./lib/format.js";

const STORAGE_KEY = "multi-calculator.tabs.v1";
const LEGACY_KEYS = [
  "multi-calculator.prices.v1",
  "multi-calculator.soap.v1",
];
const THEME_KEY = "multi-calculator.theme";

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeRow(price = "", ml = "") {
  return { id: uid(), price, ml };
}

function sanitizeRows(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row) =>
      row &&
      typeof row.id === "string" &&
      typeof row.price === "string" &&
      typeof row.ml === "string",
  );
}

/** Order rows by size (ml, ascending); rows without a usable size stay last. */
function sortRowsByMl(rows) {
  return [...rows].sort((a, b) => {
    const aMl = parseMl(a.ml);
    const bMl = parseMl(b.ml);
    if (aMl === null && bMl === null) return 0;
    if (aMl === null) return 1;
    if (bMl === null) return -1;
    return aMl - bMl;
  });
}

function makeTab(name, rows) {
  return { id: uid(), name, rows: rows.length ? rows : [makeRow()] };
}

function readState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.tabs)) {
        const tabs = parsed.tabs
          .filter((tab) => tab && typeof tab.id === "string")
          .map((tab) =>
            makeTab(
              typeof tab.name === "string" && tab.name.trim()
                ? tab.name.trim()
                : "Daftar",
              sortRowsByMl(sanitizeRows(tab.rows)),
            ),
          );
        if (tabs.length) {
          const activeTabId = tabs.some((tab) => tab.id === parsed.activeTabId)
            ? parsed.activeTabId
            : tabs[0].id;
          return { tabs, activeTabId };
        }
      }
    }

    // Migrate data saved by earlier versions (plain row arrays).
    for (const key of LEGACY_KEYS) {
      const legacy = window.localStorage.getItem(key);
      if (!legacy) continue;
      const rows = sortRowsByMl(sanitizeRows(JSON.parse(legacy)));
      if (rows.length) {
        const tab = makeTab("Daftar 1", rows);
        return { tabs: [tab], activeTabId: tab.id };
      }
    }
  } catch (error) {
    console.warn("Could not read saved data:", error);
  }

  const tab = makeTab("Daftar 1", [makeRow("10000", "100"), makeRow()]);
  return { tabs: [tab], activeTabId: tab.id };
}

function setMeta(selector, content) {
  const meta = document.querySelector(selector);
  if (meta) meta.setAttribute("content", content);
}

export default function App() {
  const [{ tabs, activeTabId }, setState] = useState(readState);
  const [editingTabId, setEditingTabId] = useState(null);
  const [editingRowId, setEditingRowId] = useState(null);
  const [draftName, setDraftName] = useState("");
  const [quickSize, setQuickSize] = useState("");
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) || "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tabs, activeTabId }));
    } catch (error) {
      console.warn("Could not save data:", error);
    }
  }, [tabs, activeTabId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
    const isDark = theme === "dark";
    setMeta('meta[name="theme-color"]', isDark ? "#070a13" : "#f4f5fb");
    setMeta(
      'meta[name="apple-mobile-web-app-status-bar-style"]',
      isDark ? "black-translucent" : "default",
    );
  }, [theme]);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const rows = activeTab ? activeTab.rows : [];

  const items = useMemo(
    () => rows.map((row) => ({ ...row, perMl: pricePerMl(row.price, row.ml) })),
    [rows],
  );

  const validItems = useMemo(
    () => items.filter((item) => item.perMl !== null),
    [items],
  );

  const best = useMemo(
    () =>
      validItems.reduce(
        (current, item) =>
          current === null || item.perMl < current.perMl ? item : current,
        null,
      ),
    [validItems],
  );

  const worst = useMemo(
    () =>
      validItems.reduce(
        (current, item) =>
          current === null || item.perMl > current.perMl ? item : current,
        null,
      ),
    [validItems],
  );

  /* ── Tabs ── */
  const patchTab = (tabId, patch) => {
    setState((current) => ({
      ...current,
      tabs: current.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, ...patch } : tab,
      ),
    }));
  };

  const switchTab = (tabId) => {
    setEditingTabId(null);
    setEditingRowId(null);
    setState((current) => ({
      ...current,
      activeTabId: tabId,
      // Leaving a tab is a safe moment to re-order its rows by size.
      tabs: current.tabs.map((tab) => ({
        ...tab,
        rows: sortRowsByMl(tab.rows),
      })),
    }));
  };

  const addTab = () => {
    const tab = makeTab(`Daftar ${tabs.length + 1}`, [makeRow()]);
    setState((current) => ({
      tabs: [...current.tabs, tab],
      activeTabId: tab.id,
    }));
    setDraftName("");
    setEditingTabId(tab.id);
  };

  const startRename = (tab) => {
    setDraftName(tab.name);
    setEditingTabId(tab.id);
  };

  const commitRename = () => {
    if (!editingTabId) return;
    const name = draftName.trim();
    if (name) patchTab(editingTabId, { name });
    setEditingTabId(null);
  };

  const cancelRename = () => setEditingTabId(null);

  const deleteActiveTab = () => {
    if (tabs.length <= 1 || !activeTab) return;
    const hasData = activeTab.rows.some(
      (row) => pricePerMl(row.price, row.ml) !== null,
    );
    const message = `Hapus daftar "${activeTab.name}" beserta isinya?`;
    if (hasData && !window.confirm(message)) return;

    const remaining = tabs.filter((tab) => tab.id !== activeTab.id);
    setState({ tabs: remaining, activeTabId: remaining[0].id });
    setEditingTabId(null);
    setEditingRowId(null);
  };

  /* ── Rows ── */
  const addRow = (ml = "") => {
    if (!activeTab) return;
    const size = ml ? sanitizeDecimal(String(ml)) : "";
    const row = makeRow("", size);
    patchTab(activeTab.id, {
      rows: sortRowsByMl([...activeTab.rows, row]),
    });
    setEditingRowId(row.id);
  };

  const addRowFromSizeInput = (event) => {
    if (event) event.preventDefault();
    addRow(quickSize);
    setQuickSize("");
  };

  const removeRow = (rowId) => {
    if (!activeTab) return;
    const next = activeTab.rows.filter((row) => row.id !== rowId);
    patchTab(activeTab.id, {
      rows: sortRowsByMl(next.length ? next : [makeRow()]),
    });
    setEditingRowId((current) => (current === rowId ? null : current));
  };

  const resetRows = () => {
    if (!activeTab) return;
    patchTab(activeTab.id, { rows: [makeRow()] });
    setEditingRowId(null);
  };

  /* Save the modal draft, then re-order rows by size. */
  const saveEditingRow = (price, ml) => {
    if (!activeTab || !editingRowId) return;
    const next = activeTab.rows.map((row) =>
      row.id === editingRowId ? { ...row, price, ml } : row,
    );
    patchTab(activeTab.id, { rows: sortRowsByMl(next) });
    setEditingRowId(null);
  };

  const closeRowModal = useCallback(() => setEditingRowId(null), []);

  const editingRow = rows.find((row) => row.id === editingRowId) ?? null;
  const editingIndex = editingRow
    ? rows.findIndex((row) => row.id === editingRow.id) + 1
    : 0;

  const comparedCount = validItems.length;
  const bestNo = best ? items.findIndex((item) => item.id === best.id) + 1 : 0;
  const worstNo = worst ? items.findIndex((item) => item.id === worst.id) + 1 : 0;
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const showClear = items.length > 1;

  const brandName = (
    <span className="brand-name">
      <span className="brand-accent">U</span>Prices
    </span>
  );

  const brandMark = (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M12 3.2c0 0 6.4 6.1 6.4 10.4A6.4 6.4 0 0 1 12 20a6.4 6.4 0 0 1-6.4-6.4C5.6 9.3 12 3.2 12 3.2Z" />
        <path d="M9.6 13.6h4.8M10.9 11.9l-.7 1.7m3.6-1.7.7 1.7" />
      </svg>
    </span>
  );

  const themeIcon =
    theme === "dark" ? (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    );

  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="side-brand"
          href="./"
          onClick={(event) => event.preventDefault()}
          aria-label="Beranda UPrices"
          title="UPrices"
        >
          {brandMark}
          {brandName}
        </a>

        <div className="side-section">
          <div className="side-label-row">
            <span className="side-label">Daftar</span>
            <button
              type="button"
              className="side-add"
              onClick={addTab}
              aria-label="Tambah daftar"
              title="Tambah daftar"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>

          <nav className="side-list" aria-label="Daftar perbandingan">
            {tabs.map((tab) => {
              if (editingTabId === tab.id) {
                return (
                  <span key={tab.id} className="side-tab side-tab-editing">
                    <input
                      className="side-tab-input"
                      value={draftName}
                      placeholder="Nama daftar"
                      aria-label="Nama daftar"
                      autoFocus
                      onChange={(event) => setDraftName(event.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") commitRename();
                        if (event.key === "Escape") cancelRename();
                      }}
                    />
                  </span>
                );
              }

              const isActive = tab.id === activeTab.id;
              const filled = tab.rows.filter(
                (row) => pricePerMl(row.price, row.ml) !== null,
              ).length;

              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`side-tab${isActive ? " is-active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => switchTab(tab.id)}
                  onDoubleClick={() => startRename(tab)}
                  title={`${tab.name} (klik dua kali untuk ganti nama)`}
                >
                  <span className="side-tab-name">{tab.name}</span>
                  {filled > 0 ? (
                    <span className="side-tab-count">{filled}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="side-foot">
          <button
            type="button"
            className="side-action"
            onClick={() => startRename(activeTab)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" />
              <path d="M13.5 6.5l4 4" />
            </svg>
            Ganti nama daftar
          </button>
          {tabs.length > 1 ? (
            <button
              type="button"
              className="side-action is-danger"
              onClick={deleteActiveTab}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
              </svg>
              Hapus daftar
            </button>
          ) : null}
          <button type="button" className="side-action" onClick={toggleTheme}>
            {themeIcon}
            Tema {theme === "dark" ? "terang" : "gelap"}
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-inner">
            <a
              className="brand"
              href="./"
              onClick={(event) => event.preventDefault()}
              aria-label="Beranda"
              title="UPrices"
            >
              {brandMark}
            </a>

            <div className="topbar-title-wrap">
              <span className="brand-text">
                {brandName}
                <span className="brand-tag">Bandingkan harga satuan</span>
              </span>
            </div>

            <div className="topbar-actions">
              {showClear ? (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={resetRows}
                  aria-label="Bersihkan semua item"
                  title="Bersihkan"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
                  </svg>
                  <span className="ghost-label">Bersihkan</span>
                </button>
              ) : null}
              <button
                type="button"
                className="topbar-btn"
                onClick={toggleTheme}
                aria-label="Ganti tema terang/gelap"
              >
                {themeIcon}
              </button>
            </div>
          </div>
        </header>

        <main className="page">
          <div className="page-head">
            <div
              className="page-title-wrap"
              key={activeTab ? activeTab.id : "empty"}
            >
              <span className="eyebrow">Harga satuan</span>
              <h1 className="page-title">{activeTab ? activeTab.name : "Daftar"}</h1>
              <p className="page-meta">
                {comparedCount} dari {items.length} item terisi
                <span className="meta-dot" aria-hidden="true">
                  ·
                </span>
                {tabs.length} daftar tersimpan
              </p>
            </div>

            <div className="page-actions">
              {showClear ? (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={resetRows}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
                  </svg>
                  Bersihkan
                </button>
              ) : null}
              <button
                type="button"
                className="primary-btn head-add"
                onClick={() => addRow()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Tambah item
              </button>
            </div>
          </div>

          <div className="tabs">
            <div
              className="tabs-scroll no-scrollbar"
              role="tablist"
              aria-label="Daftar perbandingan"
            >
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                const filled = tab.rows.filter(
                  (row) => pricePerMl(row.price, row.ml) !== null,
                ).length;

                if (editingTabId === tab.id) {
                  return (
                    <span key={tab.id} className="tab tab-editing">
                      <input
                        className="tab-input"
                        value={draftName}
                        placeholder="Nama daftar"
                        aria-label="Nama daftar"
                        autoFocus
                        style={{ width: `${Math.max(draftName.length, 6) + 4}ch` }}
                        onChange={(event) => setDraftName(event.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") commitRename();
                          if (event.key === "Escape") cancelRename();
                        }}
                      />
                    </span>
                  );
                }

                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`tab${isActive ? " is-active" : ""}`}
                    onClick={() => switchTab(tab.id)}
                    onDoubleClick={() => startRename(tab)}
                  >
                    <span className="tab-name">{tab.name}</span>
                    {filled > 0 ? (
                      <span className="tab-count">{filled}</span>
                    ) : null}
                  </button>
                );
              })}

              <button
                type="button"
                className="tab tab-add"
                onClick={addTab}
                aria-label="Tambah daftar"
              >
                + Tambah
              </button>
            </div>

            <div className="tabs-actions">
              <button
                type="button"
                className="tab-action"
                onClick={() => startRename(activeTab)}
                aria-label="Ganti nama daftar aktif"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" />
                  <path d="M13.5 6.5l4 4" />
                </svg>
              </button>
              {tabs.length > 1 ? (
                <button
                  type="button"
                  className="tab-action"
                  onClick={deleteActiveTab}
                  aria-label="Hapus daftar aktif"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13" />
                  </svg>
                </button>
              ) : null}
            </div>
          </div>

          <div className="content-grid">
            <section className="table-card" aria-label="Perbandingan harga">
              <div className="table-card-head">
                <h2 className="panel-title">Perbandingan</h2>
                <form className="quick-add" onSubmit={addRowFromSizeInput}>
                  <span className="quick-label">Tambah ukuran</span>
                  <span className="input-shell quick-field">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="100"
                      aria-label="Ukuran baru dalam ml"
                      value={quickSize}
                      onChange={(event) =>
                        setQuickSize(sanitizeDecimal(event.target.value))
                      }
                    />
                    <span className="affix affix-end">ml</span>
                  </span>
                  <button
                    type="submit"
                    className="quick-btn"
                    aria-label="Tambah ukuran"
                    title="Tambah ukuran"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                </form>
              </div>

              {items.length === 0 ? (
                <div className="empty">
                  <p>Belum ada item. Tambahkan lewat tombol di atas.</p>
                </div>
              ) : (
                <div className="rows-table-wrap">
                  <table className="rows-table">
                    <thead>
                      <tr>
                        <th scope="col" className="cell-index">
                          #
                        </th>
                        <th scope="col" className="cell-price">
                          Harga
                        </th>
                        <th scope="col" className="cell-ml">
                          Ukuran
                        </th>
                        <th scope="col" className="cell-result">
                          Per ml
                        </th>
                        <th scope="col" className="cell-actions">
                          <span className="visually-hidden">Aksi</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => (
                        <PriceRow
                          key={item.id}
                          row={item}
                          index={index}
                          perMl={item.perMl}
                          isBest={
                            comparedCount > 1 &&
                            best !== null &&
                            item.id === best.id
                          }
                          onEdit={() => setEditingRowId(item.id)}
                          onRemove={() => removeRow(item.id)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <aside className="summary-panel" aria-label="Ringkasan perbandingan">
              <h2 className="panel-title">Ringkasan</h2>

              {comparedCount > 1 && best && worst ? (
                <table className="summary-table">
                  <thead>
                    <tr>
                      <th scope="col">Keterangan</th>
                      <th scope="col">Per ml</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="is-cheapest">
                      <td>
                        Termurah
                        <span className="summary-detail">
                          #{bestNo} · Rp {best.price} untuk {best.ml} ml
                        </span>
                      </td>
                      <td>
                        <strong>
                          Rp {formatPerMl(best.perMl)}
                          <span className="summary-unit">/ml</span>
                        </strong>
                      </td>
                    </tr>

                    <tr>
                      <td>
                        Termahal
                        <span className="summary-detail">
                          #{worstNo} · Rp {worst.price} untuk {worst.ml} ml
                        </span>
                      </td>
                      <td>
                        <strong>
                          Rp {formatPerMl(worst.perMl)}
                          <span className="summary-unit">/ml</span>
                        </strong>
                      </td>
                    </tr>

                    <tr>
                      <td>
                        Selisih
                        <span className="summary-detail">
                          {Math.round(
                            ((worst.perMl - best.perMl) / best.perMl) * 100,
                          )}
                          % lebih mahal dari yang termurah
                        </span>
                      </td>
                      <td>
                        <strong>
                          Rp {formatPerMl(worst.perMl - best.perMl)}
                          <span className="summary-unit">/ml</span>
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <p className="panel-empty">
                  Isi minimal dua item untuk melihat mana yang paling hemat.
                </p>
              )}

              <p className="foot-note">
                Data tersimpan di perangkat ini, jadi bisa dicek lagi kapan saja.
              </p>
            </aside>
          </div>
        </main>
      </div>

      {/* Dock bawah mobile: input ukuran + tombol bulat */}
      <div className="mobile-dock">
        <form className="mobile-dock-search" onSubmit={addRowFromSizeInput}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.2c0 0 6.4 6.1 6.4 10.4A6.4 6.4 0 0 1 12 20a6.4 6.4 0 0 1-6.4-6.4C5.6 9.3 12 3.2 12 3.2Z" />
          </svg>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ukuran (ml)"
            aria-label="Ukuran baru dalam ml"
            value={quickSize}
            onChange={(event) => setQuickSize(sanitizeDecimal(event.target.value))}
          />
        </form>
        <button
          type="button"
          className="mobile-dock-add"
          onClick={() => addRowFromSizeInput()}
          aria-label="Tambah item"
          title="Tambah item"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      {editingRow ? (
        <EditRowModal
          key={editingRow.id}
          row={editingRow}
          index={editingIndex}
          onSave={saveEditingRow}
          onClose={closeRowModal}
        />
      ) : null}
    </div>
  );
}
