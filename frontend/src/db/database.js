import Dexie from 'dexie';

export const DB_NAME = 'draftiq_db';

/**
 * Client-side IndexedDB schema via Dexie.
 * Security rule: NEVER store Gemini API keys inside IndexedDB.
 */
export const db = new Dexie(DB_NAME);

db.version(1).stores({
  resumes: '++id, label, fileName, score, isActive, createdAt, updatedAt',
  activity: '++id, timestamp',
});

db.version(2).stores({
  resumes: '++id, label, fileName, score, isActive, createdAt, updatedAt',
  activity: '++id, timestamp',
  chatMessages: '++id, role, createdAt',
});

db.version(3).stores({
  resumes: '++id, label, fileName, score, isActive, createdAt, updatedAt',
  activity: '++id, timestamp',
  chatMessages: '++id, role, createdAt',
  jobs: '++id, title, company, matchPercent, isActive, updatedAt',
  coverLetters: '++id, jobTitle, company, updatedAt',
});

db.version(4).stores({
  resumes: '++id, label, fileName, score, isActive, createdAt, updatedAt',
  activity: '++id, timestamp',
  chatMessages: '++id, role, createdAt',
  jobs: '++id, title, company, matchPercent, isActive, updatedAt',
  coverLetters: '++id, jobTitle, company, updatedAt',
  jobFeedCache: 'source, fetchedAt',
  applications: '++id, status, title, company, source, updatedAt',
});

db.version(5).stores({
  resumes: '++id, label, fileName, score, isActive, createdAt, updatedAt',
  activity: '++id, timestamp',
  chatMessages: '++id, role, createdAt',
  jobs: '++id, title, company, matchPercent, isActive, updatedAt',
  coverLetters: '++id, jobTitle, company, updatedAt',
  jobFeedCache: 'source, fetchedAt',
  applications: '++id, status, title, company, source, updatedAt',
  interviewSessions: '++id, roleTitle, readinessScore, completedAt',
  roadmapProgress: 'skillKey, completed, updatedAt',
});
