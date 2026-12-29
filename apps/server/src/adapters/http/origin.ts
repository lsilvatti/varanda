import type { Request } from "express";
import { plainAddress } from "../../network/networks.ts";
import type { Origin } from "../../network/visits.ts";

/** Cloudflare and Tailscale Funnel add these, and whoever visits through them cannot take them out. */
const marksOfInternet = [
  "cf-connecting-ip",
  "cf-ray",
  "cf-visitor",
  "cdn-loop",
  "tailscale-funnel-request",
];

const marksOfProxy = [
  "forwarded",
  "via",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-scheme",
  "x-real-ip",
];

export function originOf(request: Request): Origin {
  const { headers } = request;
  const listIn = (name: string) => String(headers[name] ?? "").split(",");
  const standard = [...String(headers.forwarded ?? "").matchAll(/for="?\[?([^\]";,]+)/gi)];
  const forwardedFor = [
    ...listIn("x-forwarded-for"),
    ...listIn("x-real-ip"),
    ...standard.map(([, address = ""]) => address.replace(/^(\d+(?:\.\d+){3}):\d+$/, "$1")),
  ];
  return {
    address: plainAddress(request.socket.remoteAddress ?? ""),
    isForwarded: marksOfProxy.some((name) => headers[name] !== undefined),
    forwardedFor: forwardedFor.map((address) => plainAddress(address.trim())).filter(Boolean),
    isFromInternet: marksOfInternet.some((name) => headers[name] !== undefined),
    host: hostIn(headers.host ?? ""),
  };
}

const hostIn = (host: string) => host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
