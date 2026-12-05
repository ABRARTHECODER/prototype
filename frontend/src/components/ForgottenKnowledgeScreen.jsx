import { useState } from 'react';
import { getForgottenKnowledge } from '../api';

export default function ForgottenKnowledgeScreen({ appKey }) {
  const [documentId, setDocumentId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const trimmed = documentId.trim();
    if (!trimmed) {
      setError('Please enter a document ID (for example, NT-INC-003).');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const data = await getForgottenKnowledge({ documentId: trimmed, appKey });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err?.message || 'Could not retrieve forgotten knowledge for that document ID.');
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    if (loading) return;
    setDocumentId('');
    setResult(null);
    setError('');
  }

  return (
    <section className="card screen-card forgotten-screen" aria-labelledby="forgotten-heading">
      <div className="screen-header">
        <div>
          <h2 id="forgotten-heading" className="screen-title">Forgotten Knowledge</h2>
          <p className="screen-subtitle">
            Enter a document ID (for example, NT-INC-003) to compare symptoms against older organizational records.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={handleClear}
          disabled={loading || (!documentId && !result && !error)}
        >
          Clear
        </button>
      </div>

      <form className="forgotten-form" onSubmit={handleSubmit}>
        <label htmlFor="doc-id-input" className="field-label">
          Document ID
        </label>
        <div className="forgotten-input-row">
          <input
            id="doc-id-input"
            type="text"
            className="text-input"
            value={documentId}
            onChange={(e) => setDocumentId(e.target.value)}
            placeholder="e.g., NT-INC-003"
            autoComplete="off"
            spellCheck={false}
            disabled={loading}
          />
          <button type="submit" className="btn-primary forgotten-submit-btn" disabled={loading}>
            {loading ? 'Searching...' : 'Look up'}
          </button>
        </div>
      </form>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {loading && (
        <div className="loading-card" role="status">
          <span className="loading-dot" aria-hidden="true" />
          <span>Analyzing document and searching older records&hellip; This can take a minute.</span>
        </div>
      )}

      {!loading && !result && !error && (
        <div className="empty-state">
          <p className="empty-state-title">No document looked up yet</p>
          <p className="muted-copy">
            Enter a document ID above to view its symptoms, finding, and older records searched.
          </p>
        </div>
      )}

      {!loading && result && (
        <div className="forgotten-results" aria-live="polite">
          <div className="ai-verify-note" role="note">
            <span className="doc-id-badge">{result.document_id}</span>
            <span>AI suggestion. Verify before applying.</span>
          </div>

          <div className="fk-grid">
            <article className="fk-section-card">
              <h3 className="fk-section-title">Symptoms</h3>
              <p className="fk-section-body">
                {result.symptoms && result.symptoms.trim()
                  ? result.symptoms
                  : 'No symptoms were returned for this document.'}
              </p>
            </article>

            <article className="fk-section-card">
              <h3 className="fk-section-title">Finding</h3>
              <p className="fk-section-body">
                {result.finding && result.finding.trim()
                  ? result.finding
                  : 'No finding was returned for this document.'}
              </p>
            </article>
          </div>

          <div className="fk-records-section">
            <h3 className="fk-records-heading">
              Older records searched ({result.older_records.length})
            </h3>

            {result.older_records.length === 0 ? (
              <p className="muted-copy">No older records were returned for this lookup.</p>
            ) : (
              <div className="passages-grid">
                {result.older_records.map((record, idx) => (
                  <article
                    key={`${record.document_id}-${idx}`}
                    className="passage-card"
                  >
                    <div className="passage-meta">
                      <span className="doc-id-badge">{record.document_id}</span>
                      {record.date && (
                        <span className="passage-date">{record.date}</span>
                      )}
                    </div>
                    <h4 className="passage-title">{record.title}</h4>
                    <p className="passage-content">{record.content}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
