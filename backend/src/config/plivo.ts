import https from 'node:https';
import axios from 'axios';
import { Client } from 'plivo';

let cachedKey = '';
let cachedPlivoClient: Client | null = null;

export function getPlivoClient(authId: string, authToken: string): Client {
  const key = `${authId}:${authToken}`;
  if (cachedPlivoClient && cachedKey === key) {
    return cachedPlivoClient;
  }
  // Avoid stale keep-alive sockets in plivo-node hanging after idle periods
  axios.defaults.httpsAgent = new https.Agent({ keepAlive: false });
  cachedKey = key;
  cachedPlivoClient = new Client(authId, authToken, {
    timeout: 8000,
  });
  return cachedPlivoClient;
}
