import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearChatMessages,
  listChatMessages,
  saveChatMessage,
} from '../db/resumeStore';
import { useAnalysis } from './AnalysisContext';
import { useSettings } from './SettingsContext';
import { AiAnalysisError } from '../utils/aiErrors';
import { streamCoachReply } from '../utils/geminiClient';

const CareerCoachContext = createContext(null);

function formatAnalysisSummary(analysis) {
  if (!analysis || analysis.isSample) return '';
  const parts = [`Resume quality score (deterministic JS estimate): ${analysis.score} / 100.`];
  if (Array.isArray(analysis.breakdown) && analysis.breakdown.length > 0) {
    parts.push(
      'Category breakdown:',
      ...analysis.breakdown.map(
        (c) => `- ${c.label}: ${c.earned}/${c.max} (${c.status}) — ${c.reason}`
      )
    );
  }
  if (analysis.ai?.summary) {
    parts.push(`Existing AI summary: ${analysis.ai.summary}`);
  }
  return parts.join('\n');
}

function formatJobText(job) {
  if (!job) return '';
  const title = job.title ? `Role: ${job.title}` : '';
  const company = job.company ? `Company: ${job.company}` : '';
  const desc = job.description || '';
  return [title, company, desc].filter(Boolean).join('\n');
}

export function CareerCoachProvider({ children }) {
  const { analysis, selectedJob, logActivity } = useAnalysis();
  const { apiKey, hasApiKey, hasConsented, grantConsent } = useSettings();

  const [messages, setMessages] = useState([]);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [includeResume, setIncludeResume] = useState(true);
  const [includeAnalysis, setIncludeAnalysis] = useState(true);
  const [includeJob, setIncludeJob] = useState(true);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [coachError, setCoachError] = useState(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const pendingPromptRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    listChatMessages()
      .then((rows) => {
        if (!cancelled) setMessages(rows);
      })
      .catch(() => {
        // Fallback to in-memory chat if IndexedDB is unavailable
      });
    return () => {
      cancelled = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  const hasRealResume = Boolean(analysis && !analysis.isSample && analysis.text);
  const hasRealAnalysis = Boolean(analysis && !analysis.isSample);
  const hasSelectedJob = Boolean(selectedJob);

  const activeContextTags = useMemo(() => {
    const tags = [];
    if (includeResume && hasRealResume) tags.push('Resume');
    if (includeAnalysis && hasRealAnalysis) tags.push('Analysis');
    if (includeJob && hasSelectedJob) tags.push('Job');
    return tags;
  }, [includeResume, includeAnalysis, includeJob, hasRealResume, hasRealAnalysis, hasSelectedJob]);

  const executeStream = useCallback(
    async (userText, priorMessages) => {
      const contextPayload = {
        resumeText: includeResume && hasRealResume ? analysis.text : '',
        analysisSummary: includeAnalysis && hasRealAnalysis ? formatAnalysisSummary(analysis) : '',
        jobText: includeJob && hasSelectedJob ? formatJobText(selectedJob) : '',
      };

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);
      setStreamingText('');
      setCoachError(null);

      try {
        const res = await streamCoachReply({
          apiKey,
          messages: [...priorMessages, { role: 'user', content: userText }],
          contextPayload,
          signal: controller.signal,
          onChunk: (_, accumulated) => {
            setStreamingText(accumulated);
          },
        });

        const finalText = res.text.trim();
        if (finalText) {
          const savedAssistant = await saveChatMessage({
            role: 'assistant',
            content: finalText,
            contextTags: activeContextTags,
            status: res.aborted ? 'stopped' : 'done',
          }).catch(() => ({
            id: `mem-a-${Date.now()}`,
            role: 'assistant',
            content: finalText,
            contextTags: activeContextTags,
            status: res.aborted ? 'stopped' : 'done',
            createdAt: new Date().toISOString(),
          }));
          setMessages((prev) => [...prev, savedAssistant]);
        }
      } catch (err) {
        if (err instanceof AiAnalysisError) {
          setCoachError({ code: err.code, title: err.title, message: err.message });
        } else {
          setCoachError({
            code: 'UNKNOWN_AI_ERROR',
            title: 'Coach reply failed',
            message: 'Could not reach Google Gemini right now. Please try again.',
          });
        }
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
        setStreamingText('');
      }
    },
    [
      apiKey,
      analysis,
      selectedJob,
      includeResume,
      includeAnalysis,
      includeJob,
      hasRealResume,
      hasRealAnalysis,
      hasSelectedJob,
      activeContextTags,
    ]
  );

  const sendMessage = useCallback(
    async (rawText, options = {}) => {
      const cleaned = String(rawText || '').trim();
      if (!cleaned || isStreaming || !hasApiKey) return false;

      const sendsContext = activeContextTags.length > 0;
      if (sendsContext && !hasConsented && !options.consentAlreadyGranted) {
        pendingPromptRef.current = cleaned;
        setConsentOpen(true);
        return false;
      }

      const snapshot = messages;
      const userMsg = await saveChatMessage({
        role: 'user',
        content: cleaned,
        contextTags: activeContextTags,
        status: 'done',
      }).catch(() => ({
        id: `mem-u-${Date.now()}`,
        role: 'user',
        content: cleaned,
        contextTags: activeContextTags,
        status: 'done',
        createdAt: new Date().toISOString(),
      }));

      setMessages((prev) => [...prev, userMsg]);
      logActivity('Asked Career Coach', cleaned.slice(0, 60));
      await executeStream(cleaned, snapshot);
      return true;
    },
    [isStreaming, hasApiKey, activeContextTags, hasConsented, messages, logActivity, executeStream]
  );

  const confirmConsentAndSend = useCallback(() => {
    setConsentOpen(false);
    grantConsent();
    const pending = pendingPromptRef.current;
    pendingPromptRef.current = null;
    if (pending) {
      sendMessage(pending, { consentAlreadyGranted: true });
    }
  }, [grantConsent, sendMessage]);

  const cancelConsent = useCallback(() => {
    setConsentOpen(false);
    pendingPromptRef.current = null;
  }, []);

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const retryLast = useCallback(async () => {
    if (isStreaming || !hasApiKey) return;
    const lastUserIdx = [...messages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const lastUserMsg = messages[lastUserIdx];
    const prior = messages.slice(0, lastUserIdx);
    setCoachError(null);
    await executeStream(lastUserMsg.content, prior);
  }, [isStreaming, hasApiKey, messages, executeStream]);

  const clearHistory = useCallback(async () => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setCoachError(null);
    setStreamingText('');
    try {
      await clearChatMessages();
    } catch {
      // ignore
    }
    logActivity('Cleared Coach history', 'Chat reset locally');
  }, [logActivity]);

  const resetChatState = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setCoachError(null);
    setStreamingText('');
    setWidgetOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      messages,
      widgetOpen,
      setWidgetOpen,
      includeResume,
      setIncludeResume,
      includeAnalysis,
      setIncludeAnalysis,
      includeJob,
      setIncludeJob,
      hasRealResume,
      hasRealAnalysis,
      hasSelectedJob,
      activeContextTags,
      isStreaming,
      streamingText,
      coachError,
      consentOpen,
      sendMessage,
      confirmConsentAndSend,
      cancelConsent,
      stopStreaming,
      retryLast,
      clearHistory,
      resetChatState,
      clearCoachError: () => setCoachError(null),
    }),
    [
      messages,
      widgetOpen,
      includeResume,
      includeAnalysis,
      includeJob,
      hasRealResume,
      hasRealAnalysis,
      hasSelectedJob,
      activeContextTags,
      isStreaming,
      streamingText,
      coachError,
      consentOpen,
      sendMessage,
      confirmConsentAndSend,
      cancelConsent,
      stopStreaming,
      retryLast,
      clearHistory,
      resetChatState,
    ]
  );

  return (
    <CareerCoachContext.Provider value={value}>{children}</CareerCoachContext.Provider>
  );
}

export function useCareerCoach() {
  const ctx = useContext(CareerCoachContext);
  if (!ctx) {
    throw new Error('useCareerCoach must be used inside CareerCoachProvider');
  }
  return ctx;
}
