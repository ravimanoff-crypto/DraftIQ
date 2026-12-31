import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  appendActivity,
  clearAllLocalDb,
  deleteApplication,
  deleteCoverLetter,
  deleteInterviewSession,
  deleteJobMatch,
  deleteResumeVersion,
  getActiveJob,
  getActiveResume,
  listActivity,
  listApplications,
  listCoverLetters,
  listInterviewSessions,
  listResumeVersions,
  listRoadmapProgress,
  listSavedJobs,
  renameResumeVersion,
  saveApplication,
  saveCoverLetter,
  saveInterviewSession,
  saveJobMatch,
  saveResumeVersion,
  setActiveResume,
  setRoadmapSkillDone,
  updateApplication,
  updateResumeAi,
} from '../db/resumeStore';
import { computeOverallReadiness } from '../utils/interviewCoach';

const AnalysisContext = createContext(null);

/**
 * Manages active resume analysis, IndexedDB-persisted versions, saved jobs,
 * cover letter drafts, and activity log.
 * Security rule: API keys are NEVER stored here or in IndexedDB.
 */
export function AnalysisProvider({ children }) {
  const [analysis, setAnalysisState] = useState(null);
  const [versions, setVersions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [savedJobs, setSavedJobs] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviewSessions, setInterviewSessions] = useState([]);
  const [roadmapProgress, setRoadmapProgress] = useState({});
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState('');
  const activityIdRef = useRef(0);

  // Real match score derived strictly from active saved job (null until measured)
  const matchScore =
    selectedJob && Number.isFinite(Number(selectedJob.matchPercent))
      ? Number(selectedJob.matchPercent)
      : null;

  // Real interview readiness strictly from completed mock interview sessions (null until measured)
  const interviewReadiness = useMemo(
    () => computeOverallReadiness(interviewSessions),
    [interviewSessions]
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [
          savedVersions,
          active,
          savedActivity,
          jobs,
          activeJob,
          drafts,
          apps,
          sessions,
          roadmap,
        ] = await Promise.all([
          listResumeVersions(),
          getActiveResume(),
          listActivity(),
          listSavedJobs(),
          getActiveJob(),
          listCoverLetters(),
          listApplications(),
          listInterviewSessions(),
          listRoadmapProgress(),
        ]);
        if (cancelled) return;
        setVersions(savedVersions);
        setAnalysisState(active || null);
        setActivity(savedActivity);
        setSavedJobs(jobs);
        setSelectedJob(activeJob || null);
        setCoverLetters(drafts);
        setApplications(apps);
        setInterviewSessions(sessions);
        setRoadmapProgress(roadmap);
        setDbReady(true);
      } catch {
        if (cancelled) return;
        setDbError(
          'Local browser storage (IndexedDB) is unavailable. Data stays in memory for this session only.'
        );
        setDbReady(true);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const logActivity = useCallback((label, detail = '') => {
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel) return;
    const cleanDetail = String(detail || '').trim();

    activityIdRef.current += 1;
    const optimistic = {
      id: `mem-${activityIdRef.current}`,
      label: cleanLabel,
      detail: cleanDetail,
      timestamp: new Date().toISOString(),
    };
    setActivity((prev) => [optimistic, ...prev].slice(0, 25));

    appendActivity(cleanLabel, cleanDetail)
      .then((persisted) => {
        if (!persisted) return;
        setActivity((prev) =>
          prev.map((item) => (item.id === optimistic.id ? persisted : item))
        );
      })
      .catch(() => {
        // Keep in-memory entry if IndexedDB write fails
      });
  }, []);

  const setAnalysis = useCallback((nextValue) => {
    setAnalysisState(nextValue);
  }, []);

  const saveNewVersion = useCallback(async (resumeData) => {
    try {
      const saved = await saveResumeVersion(resumeData);
      const updatedList = await listResumeVersions();
      setVersions(updatedList);
      setAnalysisState(saved);
      setDbError('');
      return saved;
    } catch {
      const fallback = {
        ...resumeData,
        id: null,
        label: resumeData.label || resumeData.fileName || 'Current PDF',
        createdAt: new Date().toISOString(),
        isActive: 1,
        isSample: false,
      };
      setAnalysisState(fallback);
      setDbError('Could not save this version to IndexedDB. Your score is still active in memory.');
      return fallback;
    }
  }, []);

  const selectVersion = useCallback(async (id) => {
    try {
      const active = await setActiveResume(id);
      if (active) {
        const updatedList = await listResumeVersions();
        setVersions(updatedList);
        setAnalysisState(active);
      }
      return active;
    } catch {
      setDbError('Could not switch versions in local storage.');
      return null;
    }
  }, []);

  const renameVersion = useCallback(async (id, nextLabel) => {
    try {
      const updated = await renameResumeVersion(id, nextLabel);
      if (updated) {
        const updatedList = await listResumeVersions();
        setVersions(updatedList);
        setAnalysisState((prev) => (prev && prev.id === updated.id ? updated : prev));
      }
      return updated;
    } catch {
      setDbError('Could not rename version in local storage.');
      return null;
    }
  }, []);

  const saveAiForAnalysis = useCallback(async (targetId, expectedText, aiResult) => {
    setAnalysisState((prev) =>
      prev && !prev.isSample && prev.text === expectedText ? { ...prev, ai: aiResult } : prev
    );

    if (typeof targetId === 'number') {
      try {
        const updated = await updateResumeAi(targetId, aiResult);
        if (updated) {
          const updatedList = await listResumeVersions();
          setVersions(updatedList);
        }
      } catch {
        // AI insights remain active in memory for this session
      }
    }
  }, []);

  const deleteVersion = useCallback(async (id) => {
    try {
      const nextActive = await deleteResumeVersion(id);
      const updatedList = await listResumeVersions();
      setVersions(updatedList);
      setAnalysisState(nextActive || null);
      return nextActive;
    } catch {
      setDbError('Could not delete version from local storage.');
      return null;
    }
  }, []);

  const saveJobAnalysis = useCallback(async (jobData) => {
    try {
      const saved = await saveJobMatch(jobData);
      const jobs = await listSavedJobs();
      setSavedJobs(jobs);
      setSelectedJob(saved);
      return saved;
    } catch {
      const fallback = { ...jobData, id: null, updatedAt: new Date().toISOString(), isActive: 1 };
      setSelectedJob(fallback);
      return fallback;
    }
  }, []);

  const deleteSavedJob = useCallback(async (id) => {
    try {
      const nextActive = await deleteJobMatch(id);
      const jobs = await listSavedJobs();
      setSavedJobs(jobs);
      setSelectedJob(nextActive || null);
      return nextActive;
    } catch {
      return null;
    }
  }, []);

  const saveDraftCoverLetter = useCallback(async (draft) => {
    try {
      const saved = await saveCoverLetter(draft);
      const list = await listCoverLetters();
      setCoverLetters(list);
      return saved;
    } catch {
      return { ...draft, id: null, updatedAt: new Date().toISOString() };
    }
  }, []);

  const removeDraftCoverLetter = useCallback(async (id) => {
    try {
      await deleteCoverLetter(id);
      const list = await listCoverLetters();
      setCoverLetters(list);
    } catch {
      // ignore
    }
  }, []);

  const addApplication = useCallback(async (input) => {
    try {
      const saved = await saveApplication(input);
      const list = await listApplications();
      setApplications(list);
      return saved;
    } catch {
      return null;
    }
  }, []);

  const changeApplication = useCallback(async (id, patch) => {
    try {
      const updated = await updateApplication(id, patch);
      if (updated) {
        const list = await listApplications();
        setApplications(list);
      }
      return updated;
    } catch {
      return null;
    }
  }, []);

  const removeApplication = useCallback(async (id) => {
    try {
      await deleteApplication(id);
      const list = await listApplications();
      setApplications(list);
    } catch {
      // ignore
    }
  }, []);

  const addInterviewSession = useCallback(async (sessionInput) => {
    try {
      const saved = await saveInterviewSession(sessionInput);
      const list = await listInterviewSessions();
      setInterviewSessions(list);
      return saved;
    } catch {
      const fallback = {
        ...sessionInput,
        id: `mem-int-${Date.now()}`,
        completedAt: new Date().toISOString(),
      };
      setInterviewSessions((prev) => [fallback, ...prev]);
      return fallback;
    }
  }, []);

  const removeInterviewSession = useCallback(async (id) => {
    if (typeof id === 'number') {
      try {
        await deleteInterviewSession(id);
        const list = await listInterviewSessions();
        setInterviewSessions(list);
        return;
      } catch {
        // fallback below
      }
    }
    setInterviewSessions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggleRoadmapSkill = useCallback(async (skillKey, completed) => {
    const key = String(skillKey || '').trim().toLowerCase();
    if (!key) return;
    setRoadmapProgress((prev) => ({ ...prev, [key]: Boolean(completed) }));
    try {
      await setRoadmapSkillDone(key, completed);
    } catch {
      // Keep optimistic in-memory state if IndexedDB write fails
    }
  }, []);

  const clearAnalysis = useCallback(() => {
    setAnalysisState(null);
  }, []);

  const clearActivity = useCallback(() => {
    setActivity([]);
  }, []);

  const clearAllWorkspaceData = useCallback(async () => {
    setAnalysisState(null);
    setVersions([]);
    setActivity([]);
    setSelectedJob(null);
    setSavedJobs([]);
    setCoverLetters([]);
    setApplications([]);
    setInterviewSessions([]);
    setRoadmapProgress({});
    try {
      await clearAllLocalDb();
    } catch {
      // ignore restricted storage failures
    }
  }, []);

  const value = useMemo(
    () => ({
      analysis,
      versions,
      dbReady,
      dbError,
      selectedJob,
      savedJobs,
      coverLetters,
      applications,
      interviewSessions,
      roadmapProgress,
      setSelectedJob,
      setAnalysis,
      saveNewVersion,
      selectVersion,
      renameVersion,
      saveAiForAnalysis,
      deleteVersion,
      saveJobAnalysis,
      deleteSavedJob,
      saveDraftCoverLetter,
      removeDraftCoverLetter,
      addApplication,
      changeApplication,
      removeApplication,
      addInterviewSession,
      removeInterviewSession,
      toggleRoadmapSkill,
      clearAnalysis,
      clearAllWorkspaceData,
      activity,
      logActivity,
      clearActivity,
      matchScore,
      interviewReadiness,
    }),
    [
      analysis,
      versions,
      dbReady,
      dbError,
      selectedJob,
      savedJobs,
      coverLetters,
      applications,
      interviewSessions,
      roadmapProgress,
      setAnalysis,
      saveNewVersion,
      selectVersion,
      renameVersion,
      saveAiForAnalysis,
      deleteVersion,
      saveJobAnalysis,
      deleteSavedJob,
      saveDraftCoverLetter,
      removeDraftCoverLetter,
      addApplication,
      changeApplication,
      removeApplication,
      addInterviewSession,
      removeInterviewSession,
      toggleRoadmapSkill,
      clearAnalysis,
      clearAllWorkspaceData,
      activity,
      logActivity,
      clearActivity,
      matchScore,
      interviewReadiness,
    ]
  );

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) {
    throw new Error('useAnalysis must be used inside AnalysisProvider');
  }
  return ctx;
}
