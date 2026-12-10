// Name picker: paste a class list, then draw names at random without repeats.
import { useMemo, useState } from 'react';
import { parseNames, pickRandom } from '../lib/picker';

// Render the input box, the draw button, the latest pick and the names still in the pool.
export default function NamePicker() {
  // Raw text the teacher pasted or typed. Kept separate so editing does not reset the pool.
  const [text, setText] = useState('');
  // Names not yet drawn in the current round.
  const [pool, setPool] = useState<string[]>([]);
  // Most recent name drawn, shown in large type.
  const [lastPick, setLastPick] = useState<string | null>(null);
  // Names already called this round, shown below the pool.
  const [drawn, setDrawn] = useState<string[]>([]);

  // Parse the text box into a clean list. Only recomputed when the text changes.
  const allNames = useMemo(() => parseNames(text), [text]);

  // Load the parsed names into the pool and start a fresh round.
  const startRound = () => {
    setPool(allNames);
    setDrawn([]);
    setLastPick(null);
  };

  // Draw one name from the pool. The picked name moves to the drawn list.
  const draw = () => {
    const result = pickRandom(pool);
    if (!result) return;

    setLastPick(result.picked);
    setPool(result.remaining);
    setDrawn((current) => [...current, result.picked]);
  };

  return (
    <section className="tool" aria-labelledby="picker-title">
      <h2 id="picker-title">Name picker</h2>
      <p className="hint">
        Paste one name per line. Each draw removes that name from the pool, so nobody
        is picked twice in the same round.
      </p>

      <label className="field">
        <span className="field__label">Class list ({allNames.length} names)</span>
        <textarea
          rows={8}
          value={text}
          placeholder={'Ana\nBen\nChloe'}
          onChange={(e) => setText(e.target.value)}
        />
      </label>

      <div className="row-actions">
        <button type="button" className="button" onClick={startRound} disabled={allNames.length === 0}>
          Start new round
        </button>
        <button type="button" className="button button--primary" onClick={draw} disabled={pool.length === 0}>
          Draw a name
        </button>
      </div>

      <div className="picker-display" role="status" aria-live="polite">
        {lastPick ? (
          <p className="picker-display__name">{lastPick}</p>
        ) : (
          <p className="hint">
            {pool.length === 0 && drawn.length > 0
              ? 'Everyone has been picked. Start a new round to go again.'
              : 'Start a round, then draw.'}
          </p>
        )}
      </div>

      <div className="picker-lists">
        <div>
          <h3>Still in the pool ({pool.length})</h3>
          <ul>
            {pool.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Already drawn ({drawn.length})</h3>
          <ul>
            {drawn.map((name, index) => (
              <li key={`${name}-${index}`}>{name}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
