import { createRouter, createWebHistory } from "vue-router";
import { ROOM_CODE_PATTERN } from "./lib/ids";

const VotePage = () => import("./pages/VotePage.vue");

// The audience owns the site root: the address on screen is just the domain,
// and a room is the domain plus its code. Route matching ignores case.
export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", component: VotePage },
    { path: `/:code(${ROOM_CODE_PATTERN})`, component: VotePage },
    { path: "/control", component: () => import("./pages/ControlPage.vue") },
    { path: "/view/:graphic", component: () => import("./pages/ViewPage.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
