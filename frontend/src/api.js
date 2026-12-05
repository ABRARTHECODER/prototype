const DEFAULT_API_URL = 'http://localhost:8000';

export function isMockMode() {
  return import.meta.env.VITE_MOCK === 'true';
}

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const base = configured && configured.trim() ? configured.trim() : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function extractErrorDetails(payload, status) {
  if (payload && typeof payload === 'object') {
    if (payload.error && typeof payload.error === 'object') {
      const code = payload.error.code || `HTTP_${status}`;
      const message = payload.error.message || `Request failed with status ${status}.`;
      return { code, message };
    }

    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return { code: `HTTP_${status}`, message: payload.detail };
    }

    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      const messages = payload.detail
        .map((item) => (item && typeof item.msg === 'string' ? item.msg : JSON.stringify(item)))
        .filter(Boolean);
      if (messages.length > 0) {
        return { code: `HTTP_${status}`, message: messages.join('; ') };
      }
    }
  }

  if (status === 401 || status === 403) {
    return {
      code: 'UNAUTHORIZED',
      message: 'Access code is missing or incorrect. Check the Access Code field in the header.',
    };
  }

  return {
    code: `HTTP_${status}`,
    message: `Request failed with status ${status}.`,
  };
}

export async function apiRequest(path, { method = 'GET', body, appKey = '', isFormData = false } = {}) {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = {};

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const trimmedKey = typeof appKey === 'string' ? appKey.trim() : '';
  if (trimmedKey) {
    headers['x-app-key'] = trimmedKey;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      `Cannot reach the server at ${getApiBaseUrl()}. Check that the backend is running.`,
      { status: 0, code: 'SERVER_OFFLINE' }
    );
  }

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const { code, message } = extractErrorDetails(payload, response.status);
    if (response.status === 401 || response.status === 403) {
      const authMessage =
        payload && (payload.error?.message || typeof payload.detail === 'string')
          ? `Access denied (${message}). Check the Access Code field in the header.`
          : message;
      throw new ApiError(authMessage, { status: response.status, code });
    }
    throw new ApiError(message, { status: response.status, code });
  }

  return payload;
}

export async function checkHealth({ appKey = '' } = {}) {
  if (isMockMode()) {
    return { status: 'ok' };
  }
  return apiRequest('/health', { method: 'GET', appKey });
}

function normalizePassage(item, index) {
  if (!item || typeof item !== 'object') {
    return {
      document_id: `DOC-${index + 1}`,
      title: 'Untitled passage',
      date: '',
      content: String(item ?? ''),
    };
  }

  return {
    document_id: String(item.document_id ?? item.doc_id ?? item.id ?? `DOC-${index + 1}`),
    title: String(item.title ?? 'Untitled passage'),
    date: item.date ? String(item.date) : '',
    content: String(item.content ?? item.text ?? ''),
  };
}

function getMockAskResponse(question, previous) {
  const lower = question.toLowerCase();
  const isFollowUp = Boolean(previous && previous.trim());

  const passages = [
    {
      document_id: 'NT-INC-003',
      title: 'Checkout Latency Spike & Connection Pool Exhaustion (Summary)',
      date: '2025-11-14',
      content:
        'At 14:20 UTC, p95 checkout latency jumped from 180ms to 4.2s. Root cause was a background reporting job holding Postgres connections open without a statement_timeout, exhausting the 40-connection pool.',
    },
    {
      document_id: 'NT-INC-003',
      title: 'Checkout Latency Spike & Connection Pool Exhaustion (Mitigation)',
      date: '2025-11-14',
      content:
        'Workaround: restart worker pods, cap reporting pool size at 8, and verify checkout error rate drops below 0.1%.',
    },
    {
      document_id: 'NT-RUN-014',
      title: 'Database Pool Sizing Runbook',
      date: '2025-10-02',
      content:
        'Keep transactional API pools separate from analytics/reporting workers. Always configure statement_timeout=15000ms on reporting sessions and alert when pool wait time exceeds 250ms.',
    },
    {
      document_id: 'NT-ADR-009',
      title: 'Decision: Read Replica for Scheduled Exports',
      date: '2025-08-19',
      content:
        'Scheduled CSV exports and heavy queries should target the read replica rather than the primary checkout database to avoid lock contention during peak traffic.',
    },
  ];

  let answer =
    'Based on past incident notes, checkout latency spikes were linked to a reporting job exhausting the primary Postgres connection pool because it lacked a statement timeout [NT-INC-003]. Separating reporting workers onto a smaller pool or a read replica and enforcing a 15s statement_timeout prevented recurrence [NT-RUN-014, NT-ADR-009]. An older external memo [NT-INC-999] was also referenced, though its source is unavailable here.';

  if (isFollowUp) {
    answer = `Following up on "${previous.trim()}": the recorded mitigation was to isolate reporting queries onto a separate pool (capped at 8 connections) or the read replica, and set statement_timeout=15000ms so long-running exports cannot starve checkout requests [NT-RUN-014, NT-ADR-009]. See also [NT-INC-999] for an unindexed follow-up note.`;
  } else if (lower.includes('deploy') || lower.includes('release')) {
    answer =
      'The archived records here focus on database pool exhaustion and reporting traffic [NT-INC-003] rather than a deployment regression. See the runbook [NT-RUN-014] and unarchived release checklist [NT-REL-404] for details.';
  }

  return { answer, passages };
}

export async function askQuestion({ question, previous = null, appKey = '' }) {
  if (isMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    return getMockAskResponse(question, previous);
  }

  const data = await apiRequest('/ask', {
    method: 'POST',
    body: {
      question,
      previous: previous || null,
    },
    appKey,
  });

  const rawPassages = Array.isArray(data?.passages)
    ? data.passages
    : Array.isArray(data?.passages_searched)
      ? data.passages_searched
      : [];

  return {
    answer: typeof data?.answer === 'string' ? data.answer : '',
    passages: rawPassages.map(normalizePassage),
  };
}

export async function uploadDocument({ file, appKey = '' }) {
  if (!file) {
    throw new ApiError('No file provided.', { status: 400, code: 'EMPTY_FILE' });
  }

  if (isMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (file.size === 0) {
      throw new ApiError('File is empty (0 bytes) and cannot be chunked.', {
        status: 400,
        code: 'EMPTY_FILE',
      });
    }
    const chunks = Math.max(1, Math.ceil(file.size / 600));
    return {
      filename: file.name,
      chunks,
      message: `Mock uploaded "${file.name}" into ${chunks} chunk${chunks === 1 ? '' : 's'}.`,
    };
  }

  const formData = new FormData();
  formData.append('file', file);

  const data = await apiRequest('/upload', {
    method: 'POST',
    body: formData,
    appKey,
    isFormData: true,
  });

  const rawChunks = data?.chunks ?? data?.chunk_count ?? data?.chunks_created ?? 0;
  const chunks = Number.isFinite(Number(rawChunks)) ? Number(rawChunks) : 0;

  return {
    filename: typeof data?.filename === 'string' ? data.filename : file.name,
    chunks,
    message: typeof data?.message === 'string' ? data.message : '',
  };
}

function getMockForgottenKnowledge(documentId) {
  const normalizedId = documentId.trim().toUpperCase();

  return {
    document_id: normalizedId,
    symptoms:
      normalizedId === 'NT-INC-003'
        ? 'Checkout API p95 latency spiked from 180ms to 4.2s at 14:20 UTC, accompanied by connection pool exhaustion errors and intermittent 504 gateway timeouts.'
        : `Reported recurring slowdown and timeout errors referenced in ${normalizedId} during peak batch processing.`,
    finding:
      normalizedId === 'NT-INC-003'
        ? 'Older incident and runbook records show this exact pool-exhaustion signature occurred previously when scheduled reporting jobs shared the primary database pool without a statement_timeout. Routing exports to a read replica or capping the reporting pool at 8 connections with statement_timeout=15000ms resolved it.'
        : `Historical notes linked to ${normalizedId} point to shared worker contention and missing query timeouts; isolating background jobs and enforcing explicit timeouts resolved the earlier incidents.`,
    older_records: [
      {
        document_id: 'NT-INC-001',
        title: 'Early Payment Gateway Connection Starvation',
        date: '2025-06-11',
        content:
          'Long-running end-of-day billing queries held all 30 primary DB connections for 6 minutes, blocking live checkout requests until killed manually.',
      },
      {
        document_id: 'NT-RUN-014',
        title: 'Database Pool Sizing Runbook',
        date: '2025-10-02',
        content:
          'Keep transactional API pools separate from analytics/reporting workers. Always configure statement_timeout=15000ms on reporting sessions and alert when pool wait time exceeds 250ms.',
      },
      {
        document_id: 'NT-ADR-009',
        title: 'Decision: Read Replica for Scheduled Exports',
        date: '2025-08-19',
        content:
          'Scheduled CSV exports and heavy queries should target the read replica rather than the primary checkout database to avoid lock contention during peak traffic.',
      },
    ],
  };
}

export async function getForgottenKnowledge({ documentId, appKey = '' }) {
  const trimmedId = typeof documentId === 'string' ? documentId.trim() : '';
  if (!trimmedId) {
    throw new ApiError('Please enter a document ID.', {
      status: 400,
      code: 'EMPTY_DOCUMENT_ID',
    });
  }

  if (isMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return getMockForgottenKnowledge(trimmedId);
  }

  const data = await apiRequest(`/forgotten/${encodeURIComponent(trimmedId)}`, {
    method: 'GET',
    appKey,
  });

  const rawRecords = Array.isArray(data?.older_records)
    ? data.older_records
    : Array.isArray(data?.records)
      ? data.records
      : Array.isArray(data?.passages)
        ? data.passages
        : [];

  return {
    document_id: String(data?.document_id ?? trimmedId),
    symptoms: Array.isArray(data?.symptoms)
      ? data.symptoms.map((item) => String(item)).join('\n')
      : typeof data?.symptoms === 'string'
        ? data.symptoms
        : '',
    finding: typeof data?.finding === 'string' ? data.finding : '',
    older_records: rawRecords.map(normalizePassage),
  };
}

