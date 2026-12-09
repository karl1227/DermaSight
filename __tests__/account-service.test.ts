import { accountApi } from '../src/auth/api';

jest.mock('../src/config/auth', () => ({
  AUTH_API_URL: 'http://Emmanuels-MacBook-Air.local:3001',
}));
const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();
const user = {
  id: 'user-demo',
  email: 'demo@example.com',
  name: 'Demo',
  sex: 'Female',
  created_at: '2026-11-06T00:00:00Z',
  updated_at: '2026-11-06T00:00:00Z',
};
const response = {
  user,
  token: 'test-session',
  expiresAt: new Date(Date.now() + 600000).toISOString(),
};
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

test('manual signup reaches the stable local development account host', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => response });
  expect(
    await accountApi.signup(
      'demo@example.com',
      'test-password',
      'Demo',
      'Female',
    ),
  ).toEqual(response);
  expect(fetchMock).toHaveBeenCalledWith(
    'http://Emmanuels-MacBook-Air.local:3001/auth/signup',
    expect.objectContaining({ method: 'POST' }),
  );
});
test('Google account creation uses the same reachable service and preserves created status', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ ...response, created: true }),
  });
  expect(
    await accountApi.google('test-google-token', 'Demo', 'Female'),
  ).toEqual({ ...response, created: true });
  expect(fetchMock).toHaveBeenCalledWith(
    'http://Emmanuels-MacBook-Air.local:3001/auth/google',
    expect.objectContaining({ method: 'POST' }),
  );
});
test('offline development request explains the Mac server and phone network requirements', async () => {
  fetchMock.mockRejectedValue(new TypeError('Network request failed'));
  await expect(
    accountApi.login('demo@example.com', 'test-password'),
  ).rejects.toThrow('start the account server');
});
