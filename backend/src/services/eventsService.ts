import type { Response } from 'express';

export interface SseClient {
  id: string;
  userId?: string;
  role?: string;
  res: Response;
}

const sseClients = new Set<SseClient>();

export function registerSseClient(client: SseClient): void {
  sseClients.add(client);
}

export function removeSseClient(client: SseClient): void {
  sseClients.delete(client);
}

export function broadcastEvent(
  eventType: string,
  data: Record<string, unknown>,
  targetUserId?: string
): void {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    if (!targetUserId || client.userId === targetUserId || client.role === 'ADMIN') {
      try {
        client.res.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  }
}
