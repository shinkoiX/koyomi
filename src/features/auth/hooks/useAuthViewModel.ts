import {useEffect, useState} from 'react';

import {messages} from '@/i18n';
import {ApiError} from '@/services/http/apiClient';
import {
  getAuthConfig,
  getCurrentAuthSession,
  getOidcSignInUrl,
  loginWithPassword,
  logoutAuthSession,
} from '@/services/auth/authGateway';

import {readAndClearAuthCallbackError} from '../models/authCallback';
import type {AuthMode} from '../models/authMode';
import {
  clearAuthSession,
  readAuthSession,
  saveAuthSession,
  type AuthSession,
} from '../models/authSession';

interface AuthErrors {
  password?: string;
  username?: string;
}

export function useAuthViewModel() {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [session, setSession] = useState<AuthSession | null>(() => readAuthSession());
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [errors, setErrors] = useState<AuthErrors>({});
  const [formError, setFormError] = useState('');
  const [isInitializing, setIsInitializing] = useState(true);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;
    const callbackError = readAndClearAuthCallbackError();

    if (callbackError) {
      setFormError(messages.auth.unifiedSignInFailed);
    }

    async function initializeAuth() {
      try {
        const config = await getAuthConfig();

        if (!isActive) {
          return;
        }

        setAuthMode(config.mode);
      } catch {
        if (isActive) {
          setFormError(messages.auth.configurationFailed);
          setIsInitializing(false);
        }
        return;
      }

      try {
        const response = await getCurrentAuthSession();

        if (!isActive) {
          return;
        }

        saveAuthSession(response.session);
        setSession(response.session);
      } catch {
        if (!isActive) {
          return;
        }

        clearAuthSession();
        setSession(null);
      } finally {
        if (isActive) {
          setIsInitializing(false);
        }
      }
    }

    void initializeAuth();

    return () => {
      isActive = false;
    };
  }, []);

  async function signIn() {
    const nextErrors = validateLoginInput(username, password);
    setErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await loginWithPassword({
        password,
        username: username.trim(),
      });

      saveAuthSession(response.session);
      setSession(response.session);
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : messages.auth.signInFailed);
    } finally {
      setIsSubmitting(false);
    }
  }

  function signOut() {
    void logoutAuthSession()
      .then((response) => {
        clearAuthSession();
        setSession(null);
        setPassword('');

        if (response?.redirectTo) {
          window.location.assign(response.redirectTo);
        }
      })
      .catch(() => {
        clearAuthSession();
        setSession(null);
        setPassword('');
      });
  }

  return {
    authMode,
    errors,
    formError,
    isInitializing,
    isPasswordVisible,
    isSubmitting,
    oidcSignInUrl: getOidcSignInUrl(),
    password,
    session,
    setPassword,
    setUsername,
    signIn,
    signOut,
    togglePasswordVisibility: () => setIsPasswordVisible((isVisible) => !isVisible),
    username,
  };
}

function validateLoginInput(username: string, password: string): AuthErrors {
  const errors: AuthErrors = {};
  const normalizedUsername = username.trim();

  if (!normalizedUsername) {
    errors.username = messages.auth.usernameRequired;
  }

  if (!password) {
    errors.password = messages.auth.passwordRequired;
  }

  return errors;
}
