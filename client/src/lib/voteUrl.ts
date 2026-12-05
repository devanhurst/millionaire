// The origin phones and remote machines can reach. Set VITE_PUBLIC_URL when
// the control page runs somewhere they can't (e.g. on localhost).
export const publicBase = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, "");

export const voteUrl = (code: string) => `${publicBase}/${code}`;
export const voteHost = publicBase.replace(/^https?:\/\//, "");
