// Top-level shell for the School Tools app. It switches between the whiteboard and the calculator.
import { useState } from 'react';
import Whiteboard from './tools/Whiteboard';
import Calculator from './tools/Calculator';
import FloatingTimer from './tools/FloatingTimer';

// The two views the header can switch between.
type View = 'whiteboard' | 'calculator';

// Tab labels in display order.
const VIEWS: { id: View; label: string }[] = [
  { id: 'whiteboard', label: 'Whiteboard' },
  { id: 'calculator', label: 'Calculator' },
];

// Render the header with its tabs, the active tool and the floating timer.
export default function App() {
  const [view, setView] = useState<View>('whiteboard');

  return (
    <div className="app">
      <header className="app-header">
        <h1>School Tools</h1>
        <nav className="tabs" aria-label="Tools">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`tab${view === v.id ? ' tab--active' : ''}`}
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Both tools stay mounted, so the whiteboard keeps its undo history while the calculator is open. */}
      <main className="app-main">
        <div className="view" hidden={view !== 'whiteboard'}>
          <Whiteboard />
        </div>
        <div className="view" hidden={view !== 'calculator'}>
          <Calculator active={view === 'calculator'} />
        </div>
      </main>
      <FloatingTimer />
    </div>
  );
}
