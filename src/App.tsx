// Top-level shell for the School Tools app. It opens on the tools home screen. Choosing a tool opens the board.
import { useState } from 'react';
import Whiteboard, { type LaunchPanel } from './tools/Whiteboard';
import FloatingTimer from './tools/FloatingTimer';
import { ToolsHome, type HomeTool } from './tools/ToolsHome';

// Which screen is showing: the home list, or the board with an optional panel opened on it.
type Screen = { name: 'home' } | { name: 'board'; launchPanel: LaunchPanel | null };

// Render the header, then either the home screen or the board, and the floating timer.
export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  // Open a tool from the home list. The board mounts fresh, so the chosen panel starts open.
  const openTool = (tool: HomeTool) => setScreen({ name: 'board', launchPanel: tool.launch });

  return (
    <div className="app">
      <header className="app-header">
        <h1>School Tools</h1>
        {screen.name === 'board' && (
          <button type="button" className="button button--ghost" onClick={() => setScreen({ name: 'home' })}>
            All tools
          </button>
        )}
      </header>

      <main className="app-main">
        {screen.name === 'home' ? (
          <ToolsHome onOpen={openTool} />
        ) : (
          <Whiteboard launchPanel={screen.launchPanel} />
        )}
      </main>
      {screen.name === 'board' && <FloatingTimer />}
    </div>
  );
}
