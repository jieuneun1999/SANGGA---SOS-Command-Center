import { Injectable } from '@nestjs/common';

export type DisconnectUserHandler = (userId: number) => void;

/**
 * Decouples session revocation callers (auth logout, admin updates) from the
 * Socket.IO gateway so AuthModule and RealtimeModule avoid circular imports.
 */
@Injectable()
export class SessionRevocationService {
  private readonly handlers = new Set<DisconnectUserHandler>();

  registerDisconnectHandler(handler: DisconnectUserHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  disconnectUser(userId: number): void {
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return;
    }
    for (const handler of this.handlers) {
      handler(userId);
    }
  }
}
