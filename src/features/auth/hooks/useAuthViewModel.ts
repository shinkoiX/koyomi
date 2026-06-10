import {useEffect, useState} from 'react';

import {messages} from '@/i18n';
import {ApiError} from '@/services/http/apiClient';
import {getCurrentAuthSession, loginWithPassword, logoutAuthSession} from '@/services/auth/authGateway';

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
  const [session, setSession] = useState<AuthSession | null>(() => readAuthSession());
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [errors, setErrors] = useState<AuthErrors>({});
  const [formError, setFormError] = useState('');
  const [isInitializing, setIsInitializing] = useState(session !== null);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isAuthenticated = session !== null;

  useEffect(() => {
    const storedSession = readAuthSession();

    if (!storedSession) {
      setIsInitializing(false);
      return;
    }

    let isActive = true;

    void getCurrentAuthSession()
      .then((response) => {
        if (!isActive) {
          return;
        }

        saveAuthSession(response.session);
        setSession(response.session);
      })
      .catch(() => {
        if (!isActive) {
          return;
        }

        clearAuthSession();
        setSession(null);
      })
      .finally(() => {
        if (isActive) {
          setIsInitializing(false);
        }
      });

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
    void logoutAuthSession();
    clearAuthSession();
    setSession(null);
    setPassword('');
  }

  return {
    errors,
    formError,
    isAuthenticated,
    isInitializing,
    isPasswordVisible,
    isSubmitting,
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
