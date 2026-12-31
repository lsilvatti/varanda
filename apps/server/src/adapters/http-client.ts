import * as http from "node:http";
import * as https from "node:https";

type Options = {
  acceptsInvalidCertificate: boolean;
  timeoutInMilliseconds: number;
  headers?: http.OutgoingHttpHeaders;
  /** GET when left out. */
  method?: "POST" | "DELETE";
  body?: string;
};

/**
 * Resolves as soon as the answer begins, without following redirects. Node's fetch cannot accept an
 * invalid certificate for a single request, unlike this API.
 */
export function request(address: string, options: Options) {
  const { acceptsInvalidCertificate, timeoutInMilliseconds, headers, method, body } = options;
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    const url = new URL(address);
    const settings = {
      method,
      agent: false,
      headers: { "User-Agent": "Varanda", ...headers },
      rejectUnauthorized: !acceptsInvalidCertificate,
      signal: AbortSignal.timeout(timeoutInMilliseconds),
    };
    (url.protocol === "https:" ? https : http)
      .request(url, settings, resolve)
      .on("error", reject)
      .end(body);
  });
}

/** Such as "ECONNREFUSED". Unlike the message, it never has the address in it. */
export const codeOf = (error: unknown) =>
  error instanceof Error && "code" in error ? String(error.code) : undefined;

export const isCertificateError = (error: unknown) => /CERT|SIGNATURE/.test(codeOf(error) ?? "");
