import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AnalysisContext = createContext(null);

/**
 * Keeps the active resume analysis strictly in JavaScript memory.
 * Never persists extracted resume text to localStorage, sessionStorage, or URLs.
 */
export function AnalysisProvider({ children }) {
  const [analysis, setAnalysis] = useState(null);

  const clearAnalysis = useCallback(() => {
    setAnalysis(null);
  }, []);

  const value = useMemo(
    () => ({
      analysis,
      setAnalysis,
      clearAnalysis,
    }),
    [analysis, clearAnalysis]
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
