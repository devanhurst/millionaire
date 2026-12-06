<template>
  <div class="burst-band">
    <div class="band" />
    <slot />
  </div>
</template>

<style scoped>
.burst-band {
  position: relative;
}

/* The band behind the end-of-game straps: a slice across the middle of the
   Fastest Finger results burst, scaled to the frame's width and dimmed as the
   board dims it. */
.band {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/fastest-finger/board-bg.jpg");
  background-size: 100% auto;
  background-position: center;
  border-top: 3px solid #5d8fd0;
  border-bottom: 3px solid #5d8fd0;
}

.burst-band > :deep(:not(.band)) {
  position: relative;
}
</style>
