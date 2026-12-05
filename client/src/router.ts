import { createRouter, createWebHistory } from "vue-router";

// The audience votes on Hackbox, so the site itself is just the control page
// and the graphics.
export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: "/control" },
    { path: "/control", component: () => import("./pages/ControlPage.vue") },
    { path: "/view/:graphic", component: () => import("./pages/ViewPage.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/control" },
  ],
});
