// The origin other machines can reach. Set VITE_PUBLIC_URL when the control
// page runs somewhere they can't (e.g. on localhost).
export const publicBase = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, "");
