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
  /** Whether the token answered since the login. Only then is a login worth it to be sure. */
  let hasWorked = false;

  async function end() {
    if (token === undefined) return;
    const ended = token;
    token = undefined;
    await logOut({ login, address, acceptsInvalidCertificate, token: ended });
  }

  return {
    async ask(question: Omit<Question, "key">): Promise<FetchResult> {
      const askWith = async (token: string | null) => {
        const fetched = await fetchAnswers({ ...question, key: { kind: "session", login, token } });
        if (fetched.isSuccessful) hasWorked = true;
        return fetched;
      };
      if (token !== undefined) {
        const fetched = await askWith(token);
        // It ended there, so logging out would only be refused once more.
        if (isRefused(fetched)) token = undefined;
        // Kept until a login is answered, so that a program out of reach gets no more of them.
        else if (!(hasWorked && canBeRefused(fetched))) return fetched;
      }
      const opened = await logIn(request);
      if (!opened.isSuccessful) return opened;
      token = opened.token;
      hasWorked = false;
      const fetched = await askWith(token);
      if (isRefused(fetched)) await end();
      return fetched;
    },
    end,
  };
}

const isRefused = (result: FetchResult) => !result.isSuccessful && result.reason === "wrong-key";
const canBeRefused = (result: FetchResult) => !result.isSuccessful && result.canBeRefusal === true;
