import { ApiRequestError } from './apiRequestError';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export async function apiRequest(path, { method = 'GET', token, body } = {}) {
  if (!apiBaseUrl) {
    throw new Error(
      'O servidor não está configurado. Defina EXPO_PUBLIC_API_URL no .env e reinicie o Expo.',
    );
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error(
      `Não foi possível conectar ao backend em ${apiBaseUrl}. Confira se a API está ativa e se o celular e o computador estão na mesma rede.`,
    );
  }

  const responseText = await response.text();
  let responseBody = null;
  if (responseText) {
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = responseText;
    }
  }

  if (!response.ok) {
    const message = typeof responseBody === 'string'
      ? responseBody
      : responseBody?.message || responseBody?.error;
    throw new ApiRequestError(
      message || `O backend respondeu com HTTP ${response.status}.`,
      response.status,
    );
  }

  if (response.status === 204) return null;
  if (responseBody === null || typeof responseBody === 'string') {
    throw new Error('O backend retornou uma resposta inesperada.');
  }
  return responseBody;
}
