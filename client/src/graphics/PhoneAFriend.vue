<script setup lang="ts">
import PhoneAFriendClock from "./lifelines/PhoneAFriendClock.vue";
import { usePhoneAFriendClock } from "./lifelines/usePhoneAFriendClock";

const { visible, tenthsLeft } = usePhoneAFriendClock();
</script>

<template>
  <div class="phone-a-friend" :class="{ visible }">
    <PhoneAFriendClock :tenths-left="tenthsLeft" />
  </div>
</template>

<style scoped>
.phone-a-friend {
  position: absolute;
  top: 200px;
  right: 350px;
  transform: translateX(calc(100% + 400px));
  transition: transform 0.7s ease;
}

.phone-a-friend.visible {
  transform: translateX(0px);
}
</style>
