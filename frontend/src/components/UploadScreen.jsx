import { useRef, useState } from 'react';
import { uploadDocument } from '../api';

function isAllowedFile(file) {
  const name = (file?.name || '').toLowerCase();
  return name.endsWith('.md') || name.endsWith('.txt');
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${bytes || 0} B`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function UploadScreen({ appKey }) {
  const fileInputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  function addFiles(fileList) {
    if (uploading) return;

    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const valid = [];
    const rejectedNames = [];

    for (const file of incoming) {
      if (isAllowedFile(file)) {
        valid.push({
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          name: file.name,
          size: file.size,
          status: 'pending',
          chunks: null,
          message: '',
        });
      } else {
        rejectedNames.push(file.name);
      }
    }

    if (rejectedNames.length > 0) {
      setError(`Only .md and .txt files are supported. Skipped: ${rejectedNames.join(', ')}`);
    } else {
      setError('');
    }

    if (valid.length > 0) {
      setItems((prev) => [...prev, ...valid]);
    }
  }

  function handleFileChange(event) {
    addFiles(event.target.files);
    event.target.value = '';
  }

  function handleDragOver(event) {
    event.preventDefault();
    if (!uploading) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    addFiles(event.dataTransfer?.files);
  }

  function handleRemoveItem(id) {
    if (uploading) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearAll() {
    if (uploading) return;
    setItems([]);
    setError('');
  }

  async function handleUploadAll() {
    if (uploading) return;

    const queue = items.filter((item) => item.status === 'pending' || item.status === 'error');
    if (queue.length === 0) {
      setError('Please choose one or more .md or .txt files to upload.');
      return;
    }

    setError('');
    setUploading(true);

    for (const target of queue) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? { ...item, status: 'uploading', message: 'Uploading...' }
            : item
        )
      );

      try {
        const result = await uploadDocument({ file: target.file, appKey });
        setItems((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'success',
                  chunks: result.chunks,
                  message: result.message || 'Uploaded successfully.',
                }
              : item
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'error',
                  chunks: null,
                  message: err?.message || 'Upload failed.',
                }
              : item
          )
        );
      }
    }

    setUploading(false);
  }

  const pendingCount = items.filter(
    (item) => item.status === 'pending' || item.status === 'error'
  ).length;

  return (
    <section className="card screen-card upload-screen" aria-labelledby="upload-heading">
      <div className="screen-header">
        <div>
          <h2 id="upload-heading" className="screen-title">Upload Documents</h2>
          <p className="screen-subtitle">
            Choose or drag multiple .md or .txt files. Files are uploaded one at a time.
          </p>
        </div>

        <div className="upload-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleClearAll}
            disabled={uploading || items.length === 0}
          >
            Clear list
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleUploadAll}
            disabled={uploading || pendingCount === 0}
          >
            {uploading ? 'Uploading...' : `Upload (${pendingCount})`}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="upload-picker-block">
        <label htmlFor="file-upload-input" className="field-label">
          Select Markdown (.md) or plain text (.txt) files
        </label>

        <div
          className={`dropzone ${isDragging ? 'dropzone-active' : ''} ${uploading ? 'dropzone-disabled' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            id="file-upload-input"
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            multiple
            className="sr-only"
            onChange={handleFileChange}
            disabled={uploading}
          />
          <p className="dropzone-title">Drag and drop .md or .txt files here</p>
          <p className="muted-copy">or choose one or more files from your computer</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            Choose files
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-title">No files queued yet</p>
          <p className="muted-copy">
            Added files will appear here with individual upload status and chunk counts.
          </p>
        </div>
      ) : (
        <ul className="upload-list" aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className={`upload-item upload-item-${item.status}`}>
              <div className="upload-item-main">
                <div className="upload-item-header">
                  <span className="upload-filename">{item.name}</span>
                  <span className="upload-filesize">{formatFileSize(item.size)}</span>
                </div>

                <div className="upload-item-status-row">
                  {item.status === 'pending' && (
                    <span className="status-pill status-pending">Ready to upload</span>
                  )}
                  {item.status === 'uploading' && (
                    <span className="status-pill status-uploading">Uploading...</span>
                  )}
                  {item.status === 'success' && (
                    <span className="status-pill status-success">
                      Success &middot; {item.chunks} {item.chunks === 1 ? 'chunk' : 'chunks'}
                    </span>
                  )}
                  {item.status === 'error' && (
                    <span className="status-pill status-error">Failed</span>
                  )}

                  {item.message && (
                    <span className="upload-item-message">{item.message}</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="btn-ghost btn-small"
                onClick={() => handleRemoveItem(item.id)}
                disabled={uploading}
                aria-label={`Remove ${item.name}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
