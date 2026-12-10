// Grade calculator: a table of graded items with weights, and a live weighted average.
import { useState } from 'react';
import {
  calculateWeightedAverage,
  letterGrade,
  parseOptionalNumber,
  type GradeItem,
} from '../lib/grades';
import { createId } from '../lib/ids';

// Build a fresh, empty row. The id only needs to be unique within this list.
function newItem(): GradeItem {
  return {
    id: createId(),
    name: '',
    weight: 1,
    score: null,
    max: 100,
  };
}

// Render the editable grade table and the summary card beneath it.
export default function GradeCalculator() {
  // Start with one row so the user sees the table structure right away.
  const [items, setItems] = useState<GradeItem[]>(() => [newItem()]);

  // Replace one field on one row, leaving the other rows untouched.
  const updateItem = (id: string, patch: Partial<GradeItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  // Append a blank row at the bottom of the table.
  const addItem = () => setItems((current) => [...current, newItem()]);

  // Remove a row by id. Keep at least one row so the table never disappears.
  const removeItem = (id: string) => {
    setItems((current) =>
      current.length > 1 ? current.filter((item) => item.id !== id) : current,
    );
  };

  // Recalculate on every render. The math is cheap, so memoizing adds no value here.
  const result = calculateWeightedAverage(items);

  return (
    <section className="tool" aria-labelledby="grades-title">
      <h2 id="grades-title">Grade calculator</h2>
      <p className="hint">
        Enter a score and the maximum for each item. Leave the score blank for work
        not graded yet. Weights set how much each item counts.
      </p>

      <div className="table-wrap">
        <table className="grades-table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Weight</th>
              <th scope="col">Score</th>
              <th scope="col">Out of</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <input
                    type="text"
                    aria-label="Item name"
                    placeholder="e.g. Midterm"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    aria-label="Weight"
                    min={0}
                    step="any"
                    value={item.weight}
                    onChange={(e) =>
                      updateItem(item.id, { weight: parseOptionalNumber(e.target.value) ?? 0 })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    aria-label="Score"
                    min={0}
                    step="any"
                    value={item.score ?? ''}
                    onChange={(e) =>
                      updateItem(item.id, { score: parseOptionalNumber(e.target.value) })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    aria-label="Maximum score"
                    min={0}
                    step="any"
                    value={item.max}
                    onChange={(e) =>
                      updateItem(item.id, { max: parseOptionalNumber(e.target.value) ?? 0 })
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => removeItem(item.id)}
                    disabled={items.length === 1}
                    aria-label="Remove row"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row-actions">
        <button type="button" className="button" onClick={addItem}>
          Add item
        </button>
      </div>

      <div className="summary" role="status" aria-live="polite">
        {result.percent === null ? (
          <p>No graded items yet.</p>
        ) : (
          <>
            <p className="summary__value">
              {result.percent}% <span className="summary__letter">{letterGrade(result.percent)}</span>
            </p>
            <p className="hint">
              Based on {result.gradedItems} graded {result.gradedItems === 1 ? 'item' : 'items'}.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
