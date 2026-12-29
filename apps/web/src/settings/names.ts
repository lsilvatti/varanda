/** A name the server would refuse, although the browser takes it as filled in. */
export const isOnlySpaces = (name: string) => name !== "" && name.trim() === "";
