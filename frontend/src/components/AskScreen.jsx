import { useEffect, useRef, useState } from 'react';
import { askQuestion } from '../api';

const CITATION_TOKEN_RE = /^(?=.*[A-Z0-9_-])[A-Za-z0-9][A-Za-z0-9_-]*$/;

function parseAnswerWithCitations(text) {
  const segments = [];
  const bracketRegex = /\[([^\[\]]+)\]/g;
  let lastIndex = 0;
  let match;

  while ((match = bracketRegex.exec(text)) !== null) {
    const rawInside = match[1];
    const parts = rawInside
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);

    const isCitationGroup =
      parts.length > 0 && parts.every((part) => CITATION_TOKEN_RE.test(part));

    if (!isCitationGroup) {
      continue;
    }

    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: text.slice(lastIndex, match.index),
      });
    }

    segments.push({
      type: 'citations',
      ids: parts,
    });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  return segments;
}

function CitedAnswerText({ answer, passages, onCitationClick }) {
  const availableIds = new Set(
    (passages || []).map((passage) => passage.document_id)
  );
  const segments = parseAnswerWithCitations(answer);

  return (
    <p className="chat-text">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'text') {
          return <span key={`txt-${segIdx}`}>{segment.value}</span>;
        }

        return (
          <span key={`cit-group-${segIdx}`} className="citation-group">
            {segment.ids.map((docId, idIdx) => {
              const exists = availableIds.has(docId);

              if (!exists) {
                return (
                  <button
                    key={`cit-${segIdx}-${idIdx}-${docId}`}
                    type="button"
                    disabled
                    className="citation-btn citation-btn-missing"
                    title={`${docId}: source not found`}
                    aria-label={`${docId} (source not found)`}
                  >
                    <span>{docId}</span>
                    <span className="citation-missing-label">source not found</span>
                  </button>
                );
              }

              return (
                <button
                  key={`cit-${segIdx}-${idIdx}-${docId}`}
                  type="button"
                  className="citation-btn"
                  onClick={() => onCitationClick(docId)}
                  aria-label={`View searched passage ${docId}`}
                >
                  {docId}
                </button>
              );
            })}
          </span>
        );
      })}
    </p>
  );
}

function PassagesList({
  passages,
  expanded,
  onTogglePanel,
  expandedIndices,
  onToggleCard,
  highlightedDocId,
  firstHighlightRef,
}) {
  const count = passages.length;
  const firstMatchIndex = highlightedDocId
    ? passages.findIndex((p) => p.document_id === highlightedDocId)
    : -1;

  return (
    <div className="passages-wrapper">
      <button
        type="button"
        className="passages-toggle"
        aria-expanded={expanded}
        onClick={onTogglePanel}
      >
        <span>Passages searched ({count})</span>
        <span className="passages-chevron" aria-hidden="true">
          {expanded ? 'Hide' : 'Show'}
        </span>
      </button>

      {expanded && (
        <div className="passages-panel">
          <p className="passages-disclaimer">
            Retrieved during search. Not every passage below was necessarily used in the answer.
          </p>
          {count === 0 ? (
            <p className="muted-copy">No passages were returned for this query.</p>
          ) : (
            <div className="passages-grid">
              {passages.map((passage, idx) => {
                const isCardExpanded = expandedIndices.has(idx);
                const isFirstMatch = idx === firstMatchIndex;

                return (
                  <article
                    key={`${passage.document_id}-${idx}`}
                    ref={isFirstMatch ? firstHighlightRef : null}
                    className={`passage-card ${isFirstMatch ? 'passage-card-highlighted' : ''}`}
                  >
                    <div className="passage-meta">
                      <span className="doc-id-badge">{passage.document_id}</span>
                      <div className="passage-meta-right">
                        {passage.date && (
                          <span className="passage-date">{passage.date}</span>
                        )}
                        <button
                          type="button"
                          className="btn-ghost btn-small"
                          aria-expanded={isCardExpanded}
                          onClick={() => onToggleCard(idx)}
                        >
                          {isCardExpanded ? 'Collapse' : 'Expand'}
                        </button>
                      </div>
                    </div>
                    <h4 className="passage-title">{passage.title}</h4>
                    {isCardExpanded && (
                      <p className="passage-content">{passage.content}</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AnswerTurn({ turn }) {
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [expandedIndices, setExpandedIndices] = useState(
    () => new Set(turn.passages.map((_, idx) => idx))
  );
  const [highlightState, setHighlightState] = useState({ docId: '', tick: 0 });
  const firstMatchRef = useRef(null);

  useEffect(() => {
    if (!highlightState.docId) return undefined;

    if (firstMatchRef.current) {
      firstMatchRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }

    const timer = setTimeout(() => {
      setHighlightState({ docId: '', tick: 0 });
    }, 2200);

    return () => clearTimeout(timer);
  }, [highlightState]);

  function handleCitationClick(docId) {
    setPanelExpanded(true);
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      turn.passages.forEach((passage, idx) => {
        if (passage.document_id === docId) {
          next.add(idx);
        }
      });
      return next;
    });
    setHighlightState((prev) => ({ docId, tick: prev.tick + 1 }));
  }

  function handleTogglePanel() {
    setPanelExpanded((prev) => !prev);
  }

  function handleToggleCard(idx) {
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  }

  return (
    <div className="chat-turn">
      <div className="chat-bubble chat-bubble-user">
        <div className="chat-role">You</div>
        <p className="chat-text">{turn.question}</p>
      </div>

      <div className="chat-bubble chat-bubble-assistant">
        <div className="chat-role">Recall X</div>
        <CitedAnswerText
          answer={turn.answer}
          passages={turn.passages}
          onCitationClick={handleCitationClick}
        />
        <PassagesList
          passages={turn.passages}
          expanded={panelExpanded}
          onTogglePanel={handleTogglePanel}
          expandedIndices={expandedIndices}
          onToggleCard={handleToggleCard}
          highlightedDocId={highlightState.docId}
          firstHighlightRef={firstMatchRef}
        />
      </div>
    </div>
  );
}

export default function AskScreen({ appKey }) {
  const [messages, setMessages] = useState([]);
  const [lastQuestion, setLastQuestion] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const trimmed = input.trim();
    if (!trimmed) {
      setError('Please enter a question before sending.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const result = await askQuestion({
        question: trimmed,
        previous: lastQuestion || null,
        appKey,
      });

      const answerText =
        result.answer && result.answer.trim()
          ? result.answer
          : 'No answer text was returned by the server.';

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          question: trimmed,
          previousUsed: lastQuestion || null,
          answer: answerText,
          passages: result.passages || [],
        },
      ]);
      setLastQuestion(trimmed);
      setInput('');
    } catch (err) {
      setError(err?.message || 'Something went wrong while getting an answer.');
    } finally {
      setLoading(false);
    }
  }

  function handleNewTopic() {
    if (loading) return;
    setMessages([]);
    setLastQuestion('');
    setError('');
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  }

  return (
    <section className="card screen-card ask-screen" aria-labelledby="ask-heading">
      <div className="screen-header">
        <div>
          <h2 id="ask-heading" className="screen-title">Ask Recall X</h2>
          <p className="screen-subtitle">
            Ask a question or follow up on the same topic. Answers can take up to a minute.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={handleNewTopic}
          disabled={loading || (messages.length === 0 && !lastQuestion)}
        >
          New topic
        </button>
      </div>

      {lastQuestion && (
        <div className="topic-banner">
          <span className="topic-label">Follow-up context active:</span>{' '}
          <span className="topic-value">{lastQuestion}</span>
        </div>
      )}

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="chat-thread" aria-live="polite">
        {messages.length === 0 && !loading ? (
          <div className="empty-state">
            <p className="empty-state-title">No questions asked yet</p>
            <p className="muted-copy">
              Type a question below to search organizational notes, incident logs, and past decisions.
            </p>
          </div>
        ) : (
          messages.map((turn) => <AnswerTurn key={turn.id} turn={turn} />)
        )}

        {loading && (
          <div className="loading-card" role="status">
            <span className="loading-dot" aria-hidden="true" />
            <span>Searching organizational memory&hellip; Answers can take a minute.</span>
          </div>
        )}
      </div>

      <form className="ask-form" onSubmit={handleSubmit}>
        <label htmlFor="ask-input" className="field-label">
          {lastQuestion ? 'Ask a follow-up question' : 'Your question'}
        </label>
        <div className="ask-input-row">
          <textarea
            id="ask-input"
            className="ask-textarea"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              lastQuestion
                ? 'Ask a follow-up (previous question will be sent)...'
                : 'e.g., Why did checkout latency spike last November?'
            }
            disabled={loading}
          />
          <button type="submit" className="btn-primary ask-submit-btn" disabled={loading}>
            {loading ? 'Searching...' : 'Ask'}
          </button>
        </div>
        <p className="field-hint">Press Enter to send, or Shift+Enter for a new line.</p>
      </form>
    </section>
  );
}
