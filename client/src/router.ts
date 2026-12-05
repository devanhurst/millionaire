import { createRouter, createWebHistory } from "vue-router";

// The audience votes on Hackbox, so the site itself is the control page, at
// the root, and the graphics.
export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", component: () => import("./pages/ControlPage.vue") },
    { path: "/view/:graphic", component: () => import("./pages/ViewPage.vue") },
    // Bookmarks from when the control page lived at /control, and anything else.
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
