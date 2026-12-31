import type { FetchAnswers, FetchResult, LogIn, LogInRequest, LogOut, Question } from "./ports.ts";

type Dependencies = { logIn: LogIn; logOut: LogOut; fetchAnswers: FetchAnswers };

/**
 * Asks with a token in place of the password. The token is only here, in memory, and is used until
 * it is refused, because some programs allow few sessions at a time, and few logins.
 */
export function createSession(dependencies: Dependencies, request: LogInRequest) {
  const { logIn, logOut, fetchAnswers } = dependencies;
  const { login, address, acceptsInvalidCertificate } = request;
  /** Undefined without a session. Null is a session of a program that needs no token. */
  let token: string | null | undefined;

  async function end() {
    if (token === undefined) return;
    const ended = token;
    token = undefined;
    await logOut({ login, address, acceptsInvalidCertificate, token: ended });
  }

  return {
    async ask(question: Omit<Question, "key">): Promise<FetchResult> {
      const askWith = (token: string | null) =>
        fetchAnswers({ ...question, key: { kind: "session", login, token } });
      if (token !== undefined) {
        const fetched = await askWith(token);
        if (!isRefused(fetched)) return fetched;
        // It ended there, so logging out would only be refused once more.
        token = undefined;
      }
      const opened = await logIn(request);
      if (!opened.isSuccessful) return opened;
      token = opened.token;
      const fetched = await askWith(token);
      if (isRefused(fetched)) await end();
      return fetched;
    },
    end,
  };
}

const isRefused = (result: FetchResult) => !result.isSuccessful && result.reason === "wrong-key";
