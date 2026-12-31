import { db } from './database';

export const MAX_ACTIVITY_ENTRIES = 25;

function toRecordFromInput(input = {}, nextVersionNumber = 1, nowIso = new Date().toISOString()) {
  const fileName = String(input.fileName || 'resume.pdf').trim();
  const baseLabel = String(input.label || `v${nextVersionNumber} — ${fileName}`).trim();

  return {
    label: baseLabel.slice(0, 80),
    fileName,
    pageCount: Number(input.pageCount) || 1,
    wordCount: Number(input.wordCount) || 0,
    text: String(input.text || ''),
    extractionMetrics: input.extractionMetrics ? { ...input.extractionMetrics } : null,
    score: Number(input.score) || 0,
    maxScore: Number(input.maxScore) || 100,
    breakdown: Array.isArray(input.breakdown) ? input.breakdown : [],
    ai: input.ai || null,
    isActive: 1,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
    isSample: false,
  };
}

/**
 * Returns saved resume versions sorted newest first.
 */
export async function listResumeVersions() {
  const rows = await db.resumes.orderBy('createdAt').reverse().toArray();
  // Tie-break same-millisecond inserts by descending auto-increment id
  return rows.sort((a, b) => {
    if (b.createdAt !== a.createdAt) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    }
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Saves a newly analyzed resume version and sets it as active inside one transaction.
 */
export async function saveResumeVersion(input) {
  return db.transaction('rw', db.resumes, async () => {
    const existing = await db.resumes.toArray();
    const maxVersionNum = existing.reduce((max, row) => {
      const m = /^v(\d+)\b/i.exec(String(row.label || ''));
      const num = m ? Number(m[1]) : 0;
      return Math.max(max, num);
    }, existing.length);

    if (existing.length > 0) {
      await db.resumes.toCollection().modify({ isActive: 0 });
    }

    const record = toRecordFromInput(input, maxVersionNum + 1);
    const id = await db.resumes.add(record);
    return { ...record, id };
  });
}

/**
 * Returns the active resume version, or the newest saved version if none is flagged.
 */
export async function getActiveResume() {
  const active = await db.resumes.where('isActive').equals(1).first();
  if (active) return active;
  const all = await listResumeVersions();
  return all[0] || null;
}

/**
 * Marks the chosen version as active and clears the flag on all others.
 */
export async function setActiveResume(id) {
  const targetId = Number(id);
  return db.transaction('rw', db.resumes, async () => {
    const target = await db.resumes.get(targetId);
    if (!target) return null;
    await db.resumes.toCollection().modify({ isActive: 0 });
    const updatedAt = new Date().toISOString();
    await db.resumes.update(targetId, { isActive: 1, updatedAt });
    return { ...target, isActive: 1, updatedAt };
  });
}

/**
 * Updates a saved version's display label.
 */
export async function renameResumeVersion(id, nextLabel) {
  const targetId = Number(id);
  const cleaned = String(nextLabel || '').trim().slice(0, 80);
  if (!cleaned) return null;
  const updatedAt = new Date().toISOString();
  const count = await db.resumes.update(targetId, { label: cleaned, updatedAt });
  if (!count) return null;
  return db.resumes.get(targetId);
}

/**
 * Attaches validated Gemini AI feedback to a saved resume version.
 */
export async function updateResumeAi(id, aiResult) {
  const targetId = Number(id);
  if (!Number.isFinite(targetId)) return null;
  const updatedAt = new Date().toISOString();
  const count = await db.resumes.update(targetId, { ai: aiResult || null, updatedAt });
  if (!count) return null;
  return db.resumes.get(targetId);
}

/**
 * Deletes a saved version. If it was active, promotes the newest remaining version.
 */
export async function deleteResumeVersion(id) {
  const targetId = Number(id);
  return db.transaction('rw', db.resumes, async () => {
    const existing = await db.resumes.get(targetId);
    if (!existing) return null;

    await db.resumes.delete(targetId);
    const remaining = await listResumeVersions();
    if (remaining.length === 0) return null;

    if (existing.isActive === 1 || !remaining.some((row) => row.isActive === 1)) {
      const nextActive = remaining[0];
      await db.resumes.update(nextActive.id, { isActive: 1 });
      return { ...nextActive, isActive: 1 };
    }
    return remaining.find((row) => row.isActive === 1) || remaining[0];
  });
}

/**
 * Records a non-sensitive activity entry (never stores resume text or API keys).
 */
export async function appendActivity(label, detail = '') {
  const cleanLabel = String(label || '').trim().slice(0, 80);
  if (!cleanLabel) return null;

  const entry = {
    label: cleanLabel,
    detail: String(detail || '').trim().slice(0, 120),
    timestamp: new Date().toISOString(),
  };

  return db.transaction('rw', db.activity, async () => {
    const id = await db.activity.add(entry);
    const all = await db.activity.orderBy('timestamp').reverse().toArray();
    if (all.length > MAX_ACTIVITY_ENTRIES) {
      const staleIds = all.slice(MAX_ACTIVITY_ENTRIES).map((item) => item.id);
      await db.activity.bulkDelete(staleIds);
    }
    return { ...entry, id };
  });
}

/**
 * Lists recent workspace activity sorted newest first.
 */
export async function listActivity() {
  const rows = await db.activity.orderBy('timestamp').reverse().toArray();
  return rows.sort((a, b) => {
    if (b.timestamp !== a.timestamp) {
      return String(b.timestamp).localeCompare(String(a.timestamp));
    }
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Lists stored Career Coach chat messages in chronological order.
 */
export async function listChatMessages() {
  const rows = await db.chatMessages.orderBy('createdAt').toArray();
  return rows.sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return String(a.createdAt).localeCompare(String(b.createdAt));
    }
    return (a.id || 0) - (b.id || 0);
  });
}

/**
 * Persists a single Career Coach message (user or assistant).
 */
export async function saveChatMessage({ role, content, contextTags = [], status = 'done' }) {
  const entry = {
    role: role === 'assistant' ? 'assistant' : 'user',
    content: String(content || ''),
    contextTags: Array.isArray(contextTags) ? contextTags : [],
    status,
    createdAt: new Date().toISOString(),
  };
  const id = await db.chatMessages.add(entry);
  return { ...entry, id };
}

/**
 * Clears all Career Coach chat messages from IndexedDB.
 */
export async function clearChatMessages() {
  await db.chatMessages.clear();
}

/**
 * Lists saved job matches sorted newest updated first.
 */
export async function listSavedJobs() {
  const rows = await db.jobs.orderBy('updatedAt').reverse().toArray();
  return rows.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) {
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    }
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Saves a job match record and marks it as the active selectedJob.
 */
export async function saveJobMatch(job) {
  const nowIso = new Date().toISOString();
  return db.transaction('rw', db.jobs, async () => {
    await db.jobs.toCollection().modify({ isActive: 0 });
    const record = {
      title: String(job.title || 'Target role').trim().slice(0, 120),
      company: String(job.company || '').trim().slice(0, 100),
      description: String(job.description || ''),
      matchPercent: Number.isFinite(Number(job.matchPercent)) ? Number(job.matchPercent) : 0,
      matchedKeywords: Array.isArray(job.matchedKeywords) ? job.matchedKeywords : [],
      missingKeywords: Array.isArray(job.missingKeywords) ? job.missingKeywords : [],
      tips: Array.isArray(job.tips) ? job.tips : [],
      isActive: 1,
      updatedAt: nowIso,
    };
    const id = await db.jobs.add(record);
    return { ...record, id };
  });
}

/**
 * Returns the active selected job, if any.
 */
export async function getActiveJob() {
  const active = await db.jobs.where('isActive').equals(1).first();
  if (active) return active;
  const all = await listSavedJobs();
  return all[0] || null;
}

/**
 * Deletes a saved job match record.
 */
export async function deleteJobMatch(id) {
  const targetId = Number(id);
  return db.transaction('rw', db.jobs, async () => {
    await db.jobs.delete(targetId);
    const remaining = await listSavedJobs();
    if (remaining.length === 0) return null;
    const current = remaining.find((r) => r.isActive === 1) || remaining[0];
    if (current.isActive !== 1) {
      await db.jobs.update(current.id, { isActive: 1 });
    }
    return { ...current, isActive: 1 };
  });
}

/**
 * Lists saved cover letter drafts sorted newest first.
 */
export async function listCoverLetters() {
  const rows = await db.coverLetters.orderBy('updatedAt').reverse().toArray();
  return rows;
}

/**
 * Saves or updates a cover letter draft locally.
 */
export async function saveCoverLetter({ id = null, jobTitle = '', company = '', content = '' }) {
  const nowIso = new Date().toISOString();
  const payload = {
    jobTitle: String(jobTitle || 'Target role').trim().slice(0, 120),
    company: String(company || '').trim().slice(0, 100),
    content: String(content || ''),
    updatedAt: nowIso,
  };
  if (typeof id === 'number') {
    const updated = await db.coverLetters.update(id, payload);
    if (updated) return { ...payload, id };
  }
  const newId = await db.coverLetters.add(payload);
  return { ...payload, id: newId };
}

/**
 * Deletes a saved cover letter draft.
 */
export async function deleteCoverLetter(id) {
  await db.coverLetters.delete(Number(id));
}

/**
 * Reads cached public job-feed results for a given API source.
 */
export async function getCachedJobFeed(source) {
  return (await db.jobFeedCache.get(source)) || null;
}

/**
 * Stores normalized public job-feed listings with fetch timestamp.
 */
export async function setCachedJobFeed(source, jobs = []) {
  const entry = {
    source,
    fetchedAt: Date.now(),
    jobs: Array.isArray(jobs) ? jobs : [],
  };
  await db.jobFeedCache.put(entry);
  return entry;
}

export const APPLICATION_STAGES = ['saved', 'applied', 'interview', 'offer', 'rejected'];

/**
 * Lists tracked job applications sorted most recently updated first.
 */
export async function listApplications() {
  const rows = await db.applications.orderBy('updatedAt').reverse().toArray();
  return rows.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) {
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    }
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Adds a job application to the tracker board.
 */
export async function saveApplication(input = {}) {
  const nowIso = new Date().toISOString();
  const status = APPLICATION_STAGES.includes(input.status) ? input.status : 'saved';
  const record = {
    title: String(input.title || 'Target role').trim().slice(0, 140),
    company: String(input.company || '').trim().slice(0, 120),
    location: String(input.location || '').trim().slice(0, 120),
    url: String(input.url || '').trim().slice(0, 500),
    source: String(input.source || 'Manual').trim().slice(0, 40),
    salary: String(input.salary || '').trim().slice(0, 80),
    notes: String(input.notes || '').slice(0, 2000),
    status,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
  };
  const id = await db.applications.add(record);
  return { ...record, id };
}

/**
 * Updates an application's stage, notes, or metadata.
 */
export async function updateApplication(id, patch = {}) {
  const targetId = Number(id);
  const existing = await db.applications.get(targetId);
  if (!existing) return null;

  const updated = {
    ...existing,
    ...(typeof patch.title === 'string' ? { title: patch.title.trim().slice(0, 140) } : {}),
    ...(typeof patch.company === 'string' ? { company: patch.company.trim().slice(0, 120) } : {}),
    ...(typeof patch.location === 'string' ? { location: patch.location.trim().slice(0, 120) } : {}),
    ...(typeof patch.url === 'string' ? { url: patch.url.trim().slice(0, 500) } : {}),
    ...(typeof patch.notes === 'string' ? { notes: patch.notes.slice(0, 2000) } : {}),
    ...(APPLICATION_STAGES.includes(patch.status) ? { status: patch.status } : {}),
    updatedAt: new Date().toISOString(),
  };

  await db.applications.put(updated);
  return updated;
}

/**
 * Deletes an application from the tracker board.
 */
export async function deleteApplication(id) {
  await db.applications.delete(Number(id));
}

/**
 * Lists completed mock interview sessions sorted newest first.
 */
export async function listInterviewSessions() {
  const rows = await db.interviewSessions.orderBy('completedAt').reverse().toArray();
  return rows.sort((a, b) => {
    if (b.completedAt !== a.completedAt) {
      return String(b.completedAt).localeCompare(String(a.completedAt));
    }
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Persists a completed mock interview session.
 */
export async function saveInterviewSession(session = {}) {
  const record = {
    roleTitle: String(session.roleTitle || 'General role').trim().slice(0, 120),
    readinessScore: Math.max(0, Math.min(100, Math.round(Number(session.readinessScore) || 0))),
    questionCount: Number(session.questionCount) || 0,
    answers: Array.isArray(session.answers) ? session.answers : [],
    source: session.source === 'gemini' ? 'gemini' : 'rule_based',
    completedAt: session.completedAt || new Date().toISOString(),
  };
  const id = await db.interviewSessions.add(record);
  return { ...record, id };
}

/**
 * Deletes a completed mock interview session.
 */
export async function deleteInterviewSession(id) {
  await db.interviewSessions.delete(Number(id));
}

/**
 * Lists skill-gap roadmap completion states keyed by normalized skill name.
 */
export async function listRoadmapProgress() {
  const rows = await db.roadmapProgress.toArray();
  const map = {};
  for (const row of rows) {
    map[row.skillKey] = Boolean(row.completed);
  }
  return map;
}

/**
 * Sets completion state for a missing skill in the local learning roadmap.
 */
export async function setRoadmapSkillDone(skillKey, completed) {
  const key = String(skillKey || '').trim().toLowerCase();
  if (!key) return;
  await db.roadmapProgress.put({
    skillKey: key,
    completed: Boolean(completed),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Deletes all records from DraftIQ's IndexedDB tables.
 */
export async function clearAllLocalDb() {
  await db.transaction(
    'rw',
    db.resumes,
    db.activity,
    db.chatMessages,
    db.jobs,
    db.coverLetters,
    db.jobFeedCache,
    db.applications,
    db.interviewSessions,
    db.roadmapProgress,
    async () => {
      await db.resumes.clear();
      await db.activity.clear();
      await db.chatMessages.clear();
      await db.jobs.clear();
      await db.coverLetters.clear();
      await db.jobFeedCache.clear();
      await db.applications.clear();
      await db.interviewSessions.clear();
      await db.roadmapProgress.clear();
    }
  );
}

/**
 * Exports saved workspace data as JSON (never includes API keys).
 */
export async function exportWorkspaceData() {
  const [
    resumes,
    activity,
    chatMessages,
    jobs,
    coverLetters,
    applications,
    interviewSessions,
    roadmapProgress,
  ] = await Promise.all([
    listResumeVersions(),
    listActivity(),
    listChatMessages(),
    listSavedJobs(),
    listCoverLetters(),
    listApplications(),
    listInterviewSessions(),
    listRoadmapProgress(),
  ]);
  return {
    schemaVersion: 5,
    exportedAt: new Date().toISOString(),
    resumes,
    activity,
    chatMessages,
    jobs,
    coverLetters,
    applications,
    interviewSessions,
    roadmapProgress,
  };
}
