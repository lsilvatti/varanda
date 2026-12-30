/** For the file picker. Some systems know the type only by the ending. */
export const jsonFileTypes = "application/json,.json";

/** Saves a file on the device of the Administrator. */
export function saveFile(content: Blob, name: string) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers only start reading it after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Undefined when it is not JSON. */
export async function readJson(file: File): Promise<unknown> {
  try {
    return JSON.parse(await file.text());
  } catch {
    return undefined;
  }
}
