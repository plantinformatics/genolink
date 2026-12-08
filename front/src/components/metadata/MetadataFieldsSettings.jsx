import React, { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import styles from "./MetadataFieldsSettings.module.css";

import {
  METADATA_COLUMNS,
  DEFAULT_SELECTED_METADATA_COLUMNS,
  sanitizeSelectedColumns,
  saveSelectedColumnsToStorage,
} from "./MetadataColumns";

import { setMetadataSelectedColumns } from "../../redux/passport/passportActions";

export default function MetadataFieldsSettings({ onSaveView }) {
  const dispatch = useDispatch();

  const selectedFromRedux = useSelector(
    (s) => s.passport.metadataSelectedColumns,
  );

  const initialSelected = useMemo(
    () => sanitizeSelectedColumns(selectedFromRedux),
    [selectedFromRedux],
  );

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initialSelected);
  const [draggedColumnId, setDraggedColumnId] = useState(null);

  React.useEffect(() => {
    setDraft(initialSelected);
  }, [initialSelected]);

  const toggle = (id) => {
    setDraft((prev) => {
      const set = new Set(prev);
      if (set.has(id)) {
        set.delete(id);
        return Array.from(set);
      }

      // Newly selected columns appear first in the displayed-column order.
      return [id, ...prev];
    });
  };

  const moveColumn = (id, direction) => {
    setDraft((prev) => {
      const currentIndex = prev.indexOf(id);
      const targetIndex = currentIndex + direction;

      if (
        currentIndex === -1 ||
        targetIndex < 0 ||
        targetIndex >= prev.length
      ) {
        return prev;
      }

      const next = [...prev];
      [next[currentIndex], next[targetIndex]] = [
        next[targetIndex],
        next[currentIndex],
      ];
      return next;
    });
  };

  const handleDragStart = (event, id) => {
    setDraggedColumnId(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  };

  const handleDrop = (event, targetId) => {
    event.preventDefault();

    const sourceId = event.dataTransfer.getData("text/plain") || draggedColumnId;

    if (!sourceId || sourceId === targetId) {
      setDraggedColumnId(null);
      return;
    }

    setDraft((prev) => {
      if (!prev.includes(sourceId) || !prev.includes(targetId)) return prev;

      const next = prev.filter((id) => id !== sourceId);
      const targetIndex = next.indexOf(targetId);
      next.splice(targetIndex + 1, 0, sourceId);
      return next;
    });

    setDraggedColumnId(null);
  };

  const displayedColumns = draft
    .map((id) => METADATA_COLUMNS.find((c) => c.id === id))
    .filter(Boolean);
  const availableColumns = METADATA_COLUMNS.filter((c) => !draft.includes(c.id));

  const selectAll = () => setDraft(DEFAULT_SELECTED_METADATA_COLUMNS);
  const clearAll = () => setDraft([]);

  const onSave = async () => {
    const final = draft.length > 0 ? draft : DEFAULT_SELECTED_METADATA_COLUMNS;

    dispatch(setMetadataSelectedColumns(final));
    saveSelectedColumnsToStorage(final);

    setOpen(false);

    if (onSaveView) {
      await onSaveView(final);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={styles.openButton}
        title="Choose metadata columns"
      >
        ⚙ View
      </button>

      {open && (
        <div className={styles.overlay} onClick={() => setOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.header}>
              <h3 className={styles.title}>
                Select Metadata Columns to display
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={styles.closeButton}
              >
                ✕
              </button>
            </div>

            <div className={styles.topControls}>
              <div className={styles.actions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={selectAll}
                >
                  Select all
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={clearAll}
                >
                  Clear
                </button>
              </div>

              <div className={styles.footer}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onSave}
                >
                  Save & Refresh
                </button>
              </div>
            </div>

            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Available columns</h4>
              <div className={styles.grid}>
                {availableColumns.map((c) => (
                  <label key={c.id} className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() => toggle(c.id)}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>

            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Displayed columns</h4>
              <p className={styles.helpText}>
                Drag columns to change their order, or use the arrow buttons.
              </p>

              <div className={styles.selectedList}>
                {displayedColumns.length === 0 && (
                  <p className={styles.emptyState}>No columns selected.</p>
                )}

                {displayedColumns.map((c, index) => (
                  <div
                    key={c.id}
                    className={`${styles.selectedRow}${
                      draggedColumnId === c.id ? ` ${styles.dragging}` : ""
                    }`}
                    draggable
                    onDragStart={(event) => handleDragStart(event, c.id)}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(event) => handleDrop(event, c.id)}
                    onDragEnd={() => setDraggedColumnId(null)}
                  >
                    <span
                      className={styles.dragHandle}
                      aria-hidden="true"
                      title="Drag to reorder"
                    >
                      ⋮⋮
                    </span>
                    <span className={styles.selectedLabel}>{c.label}</span>
                    <button
                      type="button"
                      className={styles.moveButton}
                      onClick={() => moveColumn(c.id, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${c.label} up`}
                      title="Move up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={styles.moveButton}
                      onClick={() => moveColumn(c.id, 1)}
                      disabled={index === displayedColumns.length - 1}
                      aria-label={`Move ${c.label} down`}
                      title="Move down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={styles.removeButton}
                      onClick={() => toggle(c.id)}
                      aria-label={`Hide ${c.label}`}
                      title="Hide column"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
