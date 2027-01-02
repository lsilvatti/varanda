export interface AdministratorStore {
  findPasswordHash(): Promise<string | undefined>;
  /** Must be atomic: returns false when an Administrator already exists. */
  create(administrator: { passwordHash: string; createdAt: Date }): Promise<boolean>;
  /** Also leaves only one password. Returns false when there is no Administrator. */
  replacePasswordHash(passwordHash: string): Promise<boolean>;
  /** Undefined while editing asks for the password of the login. */
  findEditingPasswordHash(): Promise<string | undefined>;
  replaceEditingPasswordHash(passwordHash: string | null): Promise<void>;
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
