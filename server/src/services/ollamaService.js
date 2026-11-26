import { env } from '../config/env.js';

/**
 * Applies nomic-embed-text task prefixes when using a Nomic embedding model.
 */
function formatEmbeddingPrompt(text, taskType) {
  if (!env.ollamaEmbedModel.toLowerCase().includes('nomic')) {
    return text;
  }
  const prefix = taskType === 'query' ? 'search_query: ' : 'search_document: ';
  return `${prefix}${text}`;
}

/**
 * Generates a vector embedding for a text string using the local Ollama server.
 * @param {string} text
 * @param {'document' | 'query'} [taskType='document']
 */
export async function generateEmbedding(text, taskType = 'document') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${env.ollamaBaseUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.ollamaEmbedModel,
        prompt: formatEmbeddingPrompt(text, taskType),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Ollama embedding error (${res.status}): ${body || res.statusText}`);
    }

    const data = await res.json();
    if (!Array.isArray(data.embedding) || data.embedding.length === 0) {
      throw new Error('Ollama returned an empty embedding vector.');
    }

    return data.embedding;
  } catch (err) {
    const wrapped = new Error(
      `Failed to generate embedding via Ollama (${env.ollamaEmbedModel}). Ensure Ollama is running on Windows 11 and the model is pulled. Details: ${err.message}`
    );
    wrapped.statusCode = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Sends a chat prompt to the local Ollama server and returns the assistant message content.
 */
export async function generateChatCompletion(messages, { temperature = 0.1, format } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const payload = {
      model: env.ollamaChatModel,
      messages,
      stream: false,
      options: { temperature },
    };
    if (format) {
      payload.format = format;
    }

    const res = await fetch(`${env.ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Ollama chat error (${res.status}): ${body || res.statusText}`);
    }

    const data = await res.json();
    return data.message?.content?.trim() || '';
  } catch (err) {
    const wrapped = new Error(
      `Failed to generate response via Ollama (${env.ollamaChatModel}). Details: ${err.message}`
    );
    wrapped.statusCode = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
}
