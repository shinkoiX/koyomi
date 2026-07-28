import {messages} from '@/i18n';

export function copyReaderSelectionText(text: string) {
  if (!navigator.clipboard) {
    copyTextWithTextarea(text);
    return;
  }

  navigator.clipboard.writeText(text).catch(() => {
    copyTextWithTextarea(text);
  });
}

export function searchReaderSelectionText(text: string) {
  window.open(`https://www.google.com/search?q=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

export async function shareReaderSelectionText(text: string, onError: (message: string) => void) {
  if (!navigator.share) {
    onError(messages.reader.selection.shareUnavailable);
    return;
  }

  try {
    await navigator.share({text});
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return;
    }

    onError(messages.reader.selection.shareFailed);
  }
}

export function askChatGptWithReaderSelection(
  text: string,
  chatGptPrompt: string,
  onError: (message: string) => void,
) {
  const launchUrls = createChatGptLaunchUrls(buildChatGptPrompt(chatGptPrompt, text));
  const mobilePlatform = detectChatGptMobilePlatform(navigator.userAgent);

  if (mobilePlatform) {
    openChatGptMobileApp(
      mobilePlatform === 'android' ? launchUrls.android : launchUrls.ios,
      launchUrls.web,
      onError,
    );
    return;
  }

  window.open(launchUrls.web, '_blank', 'noopener,noreferrer');
}

export function detectChatGptMobilePlatform(userAgent: string) {
  if (/Android/i.test(userAgent)) {
    return 'android';
  }

  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    return 'ios';
  }

  return null;
}

export function isMobileBrowser() {
  return detectChatGptMobilePlatform(navigator.userAgent) !== null;
}

export function createChatGptLaunchUrls(prompt: string) {
  const encodedPrompt = encodeURIComponent(prompt);
  const web = `https://chatgpt.com/?prompt=${encodedPrompt}`;

  return {
    android: `intent://chatgpt.com/?prompt=${encodedPrompt}`
      + '#Intent;scheme=https;package=com.openai.chatgpt;'
      + `S.browser_fallback_url=${encodeURIComponent(web)};end`,
    ios: `chatgpt://?prompt=${encodedPrompt}`,
    web,
  };
}

function buildChatGptPrompt(chatGptPrompt: string, selectedText: string) {
  const trimmedPrompt = chatGptPrompt.trim();

  return trimmedPrompt ? `${trimmedPrompt}\n\n${selectedText}` : selectedText;
}

function openChatGptMobileApp(
  appUrl: string,
  fallbackUrl: string,
  onError: (message: string) => void,
) {
  let errorTimeout: number | null = window.setTimeout(() => {
    errorTimeout = null;
    onError(messages.reader.selection.chatgptOpenFailed);
    window.location.href = fallbackUrl;
  }, 1100);

  const cancelErrorPrompt = () => {
    if (document.hidden && errorTimeout !== null) {
      window.clearTimeout(errorTimeout);
      errorTimeout = null;
    }

    document.removeEventListener('visibilitychange', cancelErrorPrompt);
    window.removeEventListener('pagehide', cancelErrorPrompt);
  };

  document.addEventListener('visibilitychange', cancelErrorPrompt);
  window.addEventListener('pagehide', cancelErrorPrompt);

  try {
    window.location.href = appUrl;
  } catch {
    if (errorTimeout !== null) {
      window.clearTimeout(errorTimeout);
      errorTimeout = null;
    }

    cancelErrorPrompt();
    onError(messages.reader.selection.chatgptOpenFailed);
    window.location.href = fallbackUrl;
  }
}

function copyTextWithTextarea(text: string) {
  const textareaElement = document.createElement('textarea');
  textareaElement.value = text;
  textareaElement.setAttribute('readonly', '');
  textareaElement.style.position = 'fixed';
  textareaElement.style.left = '-9999px';
  textareaElement.style.top = '0';

  document.body.appendChild(textareaElement);
  textareaElement.select();
  document.execCommand('copy');
  textareaElement.remove();
}
