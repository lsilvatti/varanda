/**
 * The addresses of the gateways of this machine. Inside a container, Docker may show one of them
 * in place of whoever asks, and so may a router for what comes from the internet.
 */
export type ReadGateways = () => Promise<string[]>;
