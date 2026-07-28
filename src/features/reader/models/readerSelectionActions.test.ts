import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createChatGptLaunchUrls,
  detectChatGptMobilePlatform,
} from './readerSelectionActions';

test('builds an Android ChatGPT intent with an explicit package and web fallback', () => {
  const launchUrls = createChatGptLaunchUrls('Translate to ZH\n\nHello world');

  assert.equal(
    launchUrls.android,
    'intent://chatgpt.com/?prompt=Translate%20to%20ZH%0A%0AHello%20world'
      + '#Intent;scheme=https;package=com.openai.chatgpt;'
      + 'S.browser_fallback_url=https%3A%2F%2Fchatgpt.com%2F%3Fprompt%3D'
      + 'Translate%2520to%2520ZH%250A%250AHello%2520world;end',
  );
  assert.equal(
    launchUrls.web,
    'https://chatgpt.com/?prompt=Translate%20to%20ZH%0A%0AHello%20world',
  );
});

test('keeps the ChatGPT custom scheme for iOS', () => {
  const launchUrls = createChatGptLaunchUrls('解释：你好');

  assert.equal(
    launchUrls.ios,
    'chatgpt://?prompt=%E8%A7%A3%E9%87%8A%EF%BC%9A%E4%BD%A0%E5%A5%BD',
  );
});

test('detects Android and iOS without treating desktop browsers as mobile', () => {
  assert.equal(detectChatGptMobilePlatform('Mozilla/5.0 (Linux; Android 15)'), 'android');
  assert.equal(detectChatGptMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)'), 'ios');
  assert.equal(detectChatGptMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)'), null);
});
