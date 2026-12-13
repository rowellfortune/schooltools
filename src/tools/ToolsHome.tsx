// Home screen: a searchable list of the school tools. Choosing one opens the board, with that panel shown if it has one.
import { useMemo, useState } from 'react';
import Icon, { type IconName } from './Icon';
import type { LaunchPanel } from './Whiteboard';

// Every tool on the home screen. "launch" is the panel the board opens with, or null for the plain board.
interface HomeTool {
  id: string;
  label: string;
  blurb: string;
  category: 'Classroom' | 'Grades' | 'Drawing';
  icon: IconName;
  launch: LaunchPanel | null;
  badge?: 'NEW';
}

// The tools shown on the home screen, in list order.
const HOME_TOOLS: HomeTool[] = [
  { id: 'board', label: 'Whiteboard', blurb: 'Pages, drawing, rulers and protractors.', category: 'Drawing', icon: 'tools', launch: null },
  { id: 'namePicker', label: 'Name picker', blurb: 'Pick a random name from your class list.', category: 'Classroom', icon: 'dice', launch: 'namePicker' },
  { id: 'groupMaker', label: 'Group maker', blurb: 'Split the class into groups of a set size.', category: 'Classroom', icon: 'groups', launch: 'groupMaker' },
  { id: 'examMonitor', label: 'Exam monitor', blurb: 'Log when the browser window leaves the exam.', category: 'Classroom', icon: 'timer', launch: 'examMonitor', badge: 'NEW' },
  { id: 'gradeCalculator', label: 'Grade calculator', blurb: 'Weighted percentage from scores and weights.', category: 'Grades', icon: 'percent', launch: 'gradeCalculator' },
];

// Filter chips. "All" shows every tool.
const CATEGORIES = ['All', 'Classroom', 'Grades', 'Drawing'] as const;
type Category = (typeof CATEGORIES)[number];

// Props: called with the tool the user chose.
interface ToolsHomeProps {
  onOpen: (tool: HomeTool) => void;
}

// Render the search, the featured cards, the category chips and the tool list.
export function ToolsHome({ onOpen }: ToolsHomeProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('All');

  // Keep only tools that match the chip and the search text. Matching ignores case.
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return HOME_TOOLS.filter((tool) => {
      const inCategory = category === 'All' || tool.category === category;
      const matches = needle === '' || tool.label.toLowerCase().includes(needle) || tool.blurb.toLowerCase().includes(needle);
      return inCategory && matches;
    });
  }, [query, category]);

  // The two featured cards are always the board and the grade calculator.
  const featured = HOME_TOOLS.filter((t) => t.id === 'board' || t.id === 'gradeCalculator');

  return (
    <section className="tools-home" aria-label="Tools">
      <h2 className="tools-home__title">Tools for the classroom.</h2>

      <label className="tools-home__search">
        <Icon name="tools" />
        <span className="sr-only">Find a tool</span>
        <input type="search" placeholder="Find a tool" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>

      <div className="tools-home__featured">
        {featured.map((tool) => (
          <button key={tool.id} type="button" className="tools-home__card" onClick={() => onOpen(tool)}>
            <span className="tools-home__card-icon"><Icon name={tool.icon} /></span>
            <span className="tools-home__card-text">
              <strong>{tool.label}</strong>
              <span>{tool.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="tools-home__chips" role="group" aria-label="Filter by category">
        {CATEGORIES.map((name) => (
          <button
            key={name}
            type="button"
            className="tools-home__chip"
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <ul className="tools-home__list">
        {visible.map((tool) => (
          <li key={tool.id}>
            <button type="button" className="tools-home__row" onClick={() => onOpen(tool)}>
              <span className="tools-home__row-icon"><Icon name={tool.icon} /></span>
              <span className="tools-home__row-text">
                <strong>
                  {tool.label}
                  {tool.badge && <span className="tools-home__badge">{tool.badge}</span>}
                </strong>
                <span>{tool.blurb}</span>
              </span>
            </button>
          </li>
        ))}
        {visible.length === 0 && <li className="tools-home__empty">No tool matches that search.</li>}
      </ul>
    </section>
  );
}

export type { HomeTool };
