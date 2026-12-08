import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const authorizeUrl = 'https://accounts.spotify.com/authorize';
const tokenUrl = 'https://accounts.spotify.com/api/token';
const redirectUri = 'http://127.0.0.1:8888/callback';
const callbackPort = 8888;
const scopes = 'playlist-read-private playlist-read-collaborative';
const tokenFile = new URL('../.spotify-token.json', import.meta.url);
const refreshMarginMs = 60 * 1000;

function readClientId() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!clientId) {
    throw new Error('Set SPOTIFY_CLIENT_ID in .env (see .env.example).');
  }
  return clientId;
}

async function readCachedToken() {
  try {
    return JSON.parse(await readFile(tokenFile, 'utf8'));
  } catch {
    return undefined;
  }
}

async function saveToken(token) {
  await writeFile(tokenFile, `${JSON.stringify(token, null, 2)}\n`, { mode: 0o600 });
}

async function requestToken(fields) {
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
  });
  if (!response.ok) {
    const error = new Error(`Spotify token request failed (HTTP ${response.status}): ${await response.text()}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function tokenFromResponse(response, previousRefreshToken) {
  return {
    accessToken: response.access_token,
    refreshToken: response.refresh_token ?? previousRefreshToken,
    expiresAt: Date.now() + response.expires_in * 1000,
  };
}

async function refreshCachedToken(clientId, cachedToken) {
  const response = await requestToken({
    grant_type: 'refresh_token',
    refresh_token: cachedToken.refreshToken,
    client_id: clientId,
  });
  return tokenFromResponse(response, cachedToken.refreshToken);
}

function waitForAuthorizationCode(expectedState) {
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      const callbackUrl = new URL(request.url, redirectUri);
      if (callbackUrl.pathname !== '/callback') {
        response.writeHead(404).end();
        return;
      }

      response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('You can close this tab.');
      server.close();

      const error = callbackUrl.searchParams.get('error');
      if (error) {
        reject(new Error(`Spotify login failed: ${error}`));
        return;
      }
      if (callbackUrl.searchParams.get('state') !== expectedState) {
        reject(new Error('Spotify login failed: the state did not match.'));
        return;
      }
      const code = callbackUrl.searchParams.get('code');
      if (!code) {
        reject(new Error('Spotify login failed: no code came back.'));
        return;
      }
      resolve(code);
    });
    server.on('error', reject);
    server.listen(callbackPort, '127.0.0.1');
  });
}

async function logInWithBrowser(clientId) {
  const codeVerifier = randomBytes(64).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  const state = randomBytes(16).toString('base64url');

  const loginUrl = new URL(authorizeUrl);
  loginUrl.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    scope: scopes,
    state,
  });

  const codePromise = waitForAuthorizationCode(state);
  console.log(`Log in to Spotify: ${loginUrl}`);
  execFile('open', [loginUrl.href], () => {});
  const code = await codePromise;

  const response = await requestToken({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: codeVerifier,
  });
  return tokenFromResponse(response);
}

async function renewedToken(clientId, cachedToken) {
  if (!cachedToken) {
    return logInWithBrowser(clientId);
  }
  try {
    return await refreshCachedToken(clientId, cachedToken);
  } catch (error) {
    if (error.status !== 400) {
      throw error;
    }
    console.log('Saved login expired, opening Spotify in your browser.');
    return logInWithBrowser(clientId);
  }
}

export async function getAccessToken() {
  const clientId = readClientId();
  const cachedToken = await readCachedToken();
  const isCachedTokenFresh = cachedToken && cachedToken.expiresAt - Date.now() > refreshMarginMs;
  if (isCachedTokenFresh) {
    return cachedToken.accessToken;
  }

  const token = await renewedToken(clientId, cachedToken);
  await saveToken(token);
  return token.accessToken;
}
