import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const SettingsContext = createContext(null);

const REMEMBER_KEY = 'draftiq_remember_api_key';
const STORED_API_KEY = 'draftiq_gemini_api_key';
const CONSENT_KEY = 'draftiq_ai_consent';

function readBool(key) {
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function readStoredKey() {
  try {
    if (window.localStorage.getItem(REMEMBER_KEY) !== 'true') return '';
    return window.localStorage.getItem(STORED_API_KEY) || '';
  } catch {
    return '';
  }
}

function safeSetItem(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function safeRemoveItem(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

/**
 * Shared BYOK Gemini API key and consent state.
 * - API key stays in React memory by default.
 * - Written to localStorage ONLY when user explicitly enables "Remember on this device".
 * - Never logs the API key.
 */
export function SettingsProvider({ children }) {
  const [rememberOnDevice, setRememberState] = useState(() => readBool(REMEMBER_KEY));
  const [apiKey, setApiKeyState] = useState(() => readStoredKey());
  const [hasConsented, setConsentState] = useState(() => readBool(CONSENT_KEY));

  const saveApiKey = useCallback(
    (rawKey) => {
      const cleaned = String(rawKey || '').trim();
      if (!cleaned) return false;
      setApiKeyState(cleaned);
      if (rememberOnDevice) {
        safeSetItem(STORED_API_KEY, cleaned);
      } else {
        safeRemoveItem(STORED_API_KEY);
      }
      return true;
    },
    [rememberOnDevice]
  );

  const removeApiKey = useCallback(() => {
    setApiKeyState('');
    safeRemoveItem(STORED_API_KEY);
  }, []);

  const setRememberOnDevice = useCallback(
    (nextValue) => {
      const enabled = Boolean(nextValue);
      setRememberState(enabled);
      if (enabled) {
        safeSetItem(REMEMBER_KEY, 'true');
        if (apiKey) {
          safeSetItem(STORED_API_KEY, apiKey);
        }
      } else {
        // Immediately wipe any stored copy when opted out; keep in memory for this session.
        safeRemoveItem(REMEMBER_KEY);
        safeRemoveItem(STORED_API_KEY);
      }
    },
    [apiKey]
  );

  const grantConsent = useCallback(() => {
    setConsentState(true);
    safeSetItem(CONSENT_KEY, 'true');
  }, []);

  const clearAllSettings = useCallback(() => {
    setApiKeyState('');
    setRememberState(false);
    setConsentState(false);
    safeRemoveItem(STORED_API_KEY);
    safeRemoveItem(REMEMBER_KEY);
    safeRemoveItem(CONSENT_KEY);
  }, []);

  const value = useMemo(
    () => ({
      apiKey,
      hasApiKey: Boolean(apiKey),
      rememberOnDevice,
      hasConsented,
      saveApiKey,
      removeApiKey,
      setRememberOnDevice,
      grantConsent,
      clearAllSettings,
    }),
    [
      apiKey,
      rememberOnDevice,
      hasConsented,
      saveApiKey,
      removeApiKey,
      setRememberOnDevice,
      grantConsent,
      clearAllSettings,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}
