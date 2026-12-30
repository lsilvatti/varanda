/** Marks and clock speed, which say nothing about which model it is. */
const noise = /\((r|tm)\)|@\s*[\d.]+\s*[GM]Hz|\bCPU\b|\b\d+-Core Processor\b/gi;

/** The model of a processor or GPU as it is shown, or null when nothing names it. */
export function modelName(written: string): string | null {
  return written.replace(noise, " ").replace(/\s+/g, " ").trim() || null;
}
