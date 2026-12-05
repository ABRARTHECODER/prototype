import { useState } from 'react';
import { isMockMode } from './api';
import AskScreen from './components/AskScreen';
import UploadScreen from './components/UploadScreen';
import ForgottenKnowledgeScreen from './components/ForgottenKnowledgeScreen';

const NAV_ITEMS = [
  { id: 'ask', label: 'Ask', description: 'Search & follow-ups' },
  { id: 'upload', label: 'Upload', description: 'Add .md or .txt files' },
  { id: 'forgotten', label: 'Forgotten Knowledge', description: 'Lookup by doc ID' },
];

export default function App() {
  const [activeScreen, setActiveScreen] = useState('ask');
  const [appKey, setAppKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  const mockEnabled = isMockMode();
  const currentItem = NAV_ITEMS.find((item) => item.id === activeScreen) || NAV_ITEMS[0];

  function renderScreen() {
    if (activeScreen === 'ask') {
      return <AskScreen appKey={appKey} />;
    }
    if (activeScreen === 'upload') {
      return <UploadScreen appKey={appKey} />;
    }
    return <ForgottenKnowledgeScreen appKey={appKey} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">RX</div>
          <div>
            <h1 className="brand-name">Recall X</h1>
            <p className="brand-tagline">Organizational Memory</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const isActive = item.id === activeScreen;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${isActive ? 'nav-btn-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveScreen(item.id)}
              >
                <span className="nav-btn-label">{item.label}</span>
                <span className="nav-btn-desc">{item.description}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-note">
            {mockEnabled ? 'Running with local demo data' : 'Connected to live API'}
          </span>
        </div>
      </aside>

      <div className="main-column">
        <header className="top-header">
          <div className="header-left">
            <span className="mobile-brand">Recall X</span>
            <span className="header-section-title">{currentItem.label}</span>
            {mockEnabled && (
              <span className="demo-badge" title="VITE_MOCK=true is enabled">
                Demo data
              </span>
            )}
          </div>

          <div className="access-code-group">
            <label htmlFor="access-code-input" className="access-code-label">
              Access code
            </label>
            <div className="access-code-control">
              <input
                id="access-code-input"
                type={showKey ? 'text' : 'password'}
                className="access-code-input"
                value={appKey}
                onChange={(e) => setAppKey(e.target.value)}
                placeholder="Enter x-app-key"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="btn-ghost btn-small"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide access code' : 'Show access code'}
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
        </header>

        <main className="content-area">{renderScreen()}</main>
      </div>

      <nav className="mobile-tabs" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeScreen;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-tab-btn ${isActive ? 'mobile-tab-btn-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveScreen(item.id)}
            >
              {item.id === 'forgotten' ? 'Forgotten' : item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

