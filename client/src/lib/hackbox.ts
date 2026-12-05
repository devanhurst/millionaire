// Hackbox (hackbox.ca) runs the audience's phones: the control page hosts a
// room there, and the audience joins it with the code on screen.
export const hackboxBase = (import.meta.env.VITE_HACKBOX_URL || "https://hackbox.ca").replace(/\/$/, "");
export const hackboxHost = hackboxBase.replace(/^https?:\/\//, "");
export const hackboxJoinUrl = (code: string) => `${hackboxBase}/?room=${code}`;
