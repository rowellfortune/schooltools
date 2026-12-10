// Top-level shell for the School Tools app. It currently hosts the whiteboard and the floating timer.
import Whiteboard from './tools/Whiteboard';
import FloatingTimer from './tools/FloatingTimer';

// Render the header, the whiteboard and the floating timer.
export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>School Tools</h1>
      </header>

      <main className="app-main">
        <Whiteboard />
      </main>
      <FloatingTimer />
    </div>
  );
}
