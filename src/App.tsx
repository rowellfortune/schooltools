// Top-level shell: a tab bar that switches between the individual school tools.
import { useState } from 'react';
import GradeCalculator from './tools/GradeCalculator';
import NamePicker from './tools/NamePicker';
import CountdownTimer from './tools/CountdownTimer';
import Whiteboard from './tools/Whiteboard';
import FloatingTimer from './tools/FloatingTimer';

// Each tool gets a key used for state and a label shown on its tab.
type ToolKey = 'grades' | 'picker' | 'timer' | 'board';

interface ToolTab {
  key: ToolKey;
  label: string;
}

// Ordered list of tabs. Adding a tool means adding one entry here and one branch below.
const TABS: ToolTab[] = [
  { key: 'grades', label: 'Grade calculator' },
  { key: 'picker', label: 'Name picker' },
  { key: 'timer', label: 'Class timer' },
  { key: 'board', label: 'Whiteboard' },
];

// Render the header, the tab bar, and whichever tool is currently selected.
export default function App() {
  const [active, setActive] = useState<ToolKey>('grades');

  return (
    <div className="app">
      <header className="app-header">
        <h1>School Tools</h1>
        <nav className="tabs" aria-label="Tools">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={tab.key === active ? 'tab tab--active' : 'tab'}
              aria-pressed={tab.key === active}
              onClick={() => setActive(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {active === 'grades' && <GradeCalculator />}
        {active === 'picker' && <NamePicker />}
        {active === 'timer' && <CountdownTimer />}
        {active === 'board' && <Whiteboard onOpenNamePicker={() => setActive('picker')} />}
      </main>
      <FloatingTimer />
    </div>
  );
}
