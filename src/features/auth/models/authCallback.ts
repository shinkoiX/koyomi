const authErrorParameter = 'authError';

export function readAndClearAuthCallbackError() {
  const url = new URL(window.location.href);
  const authError = url.searchParams.get(authErrorParameter);

  if (!authError) {
    return '';
  }

  url.searchParams.delete(authErrorParameter);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  return authError;
}
