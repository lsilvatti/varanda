export interface AdministratorStore {
  findPasswordHash(): Promise<string | undefined>;
  /** Must be atomic: returns false when an Administrator already exists. */
  create(administrator: { passwordHash: string; createdAt: Date }): Promise<boolean>;
  /** Returns false when there is no Administrator. */
  replacePasswordHash(passwordHash: string): Promise<boolean>;
}

export type Session = { tokenHash: string; createdAt: Date; expiresAt: Date };

export interface SessionStore {
  add(session: Session): Promise<void>;
  find(tokenHash: string): Promise<Session | undefined>;
  extend(tokenHash: string, expiresAt: Date): Promise<void>;
  remove(tokenHash: string): Promise<void>;
  removeExpired(now: Date): Promise<void>;
  removeAll(): Promise<void>;
}

export interface Passwords {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export type Clock = () => Date;
