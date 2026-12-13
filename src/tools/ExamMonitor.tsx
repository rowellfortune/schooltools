// Exam monitor: records when the browser window is hidden or loses focus while the exam is running.
// Everything stays on this device. Nothing is sent anywhere.
import { useEffect, useState } from 'react';
import { summarizeFocus, type FocusEvent } from '../lib/focusLog';
import { FloatingPanel } from './SchoolTools';

// Format milliseconds as minutes and seconds, such as 2:05.
function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// Listen for the window being hidden or losing focus, and record each change while the exam runs.
function useFocusEvents(running: boolean): [FocusEvent[], () => void] {
  const [events, setEvents] = useState<FocusEvent[]>([]);

  useEffect(() => {
    if (!running) return;
    // Add one event with the current time.
    const record = (type: FocusEvent['type']) => setEvents((list) => [...list, { at: Date.now(), type }]);
    const onVisibility = () => record(document.hidden ? 'left' : 'returned');
    const onBlur = () => record('left');
    const onFocus = () => record('returned');
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [running]);

  // Clear the log. Used before a new exam.
  const reset = () => setEvents([]);
  return [events, reset];
}

// The exam monitor panel. Start the exam, watch the counts, then stop. The log stays until you reset it.
export function ExamMonitorPanel({ onClose }: { onClose: () => void }) {
  const [running, setRunning] = useState(false);
  const [events, reset] = useFocusEvents(running);
  const [now, setNow] = useState(Date.now());

  // While the exam runs, refresh the clock once a second so the time away keeps counting.
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const summary = summarizeFocus(events, running ? now : (events[events.length - 1]?.at ?? now));
  const recent = events.slice(-5).reverse();

  return (
    <FloatingPanel title="Exam monitor" startX={880} startY={40} onClose={onClose}>
      <div className="tool-row">
        <button type="button" className="button button--primary" onClick={() => setRunning((r) => !r)}>
          {running ? 'Stop exam' : 'Start exam'}
        </button>
        <button type="button" className="button" onClick={reset} disabled={running || events.length === 0}>
          Reset log
        </button>
      </div>
      <div className="tool-result" aria-live="polite">
        {running ? (summary.awayNow ? 'Window left' : 'In the window') : events.length === 0 ? 'Not running' : 'Exam stopped'}
      </div>
      <dl className="exam-stats">
        <dt>Times the window was left</dt>
        <dd>{summary.leaves}</dd>
        <dt>Time away</dt>
        <dd>{formatDuration(summary.awayMs)}</dd>
      </dl>
      {recent.length > 0 && (
        <ul className="exam-log" aria-label="Recent focus changes">
          {recent.map((event) => (
            <li key={event.at + event.type}>
              {new Date(event.at).toLocaleTimeString()} · {event.type === 'left' ? 'left the window' : 'came back'}
            </li>
          ))}
        </ul>
      )}
      <p className="tool-note">Records only on this device while the exam runs.</p>
    </FloatingPanel>
  );
}
