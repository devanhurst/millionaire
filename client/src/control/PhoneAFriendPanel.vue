<script setup lang="ts">
import { endPhoneAFriendEarly, startPhoneAFriendCountdown } from "@/state/actions";
</script>

<template>
  <section class="panel">
    <h2>Phone-a-Friend</h2>
    <div class="row">
      <button @click="startPhoneAFriendCountdown()">Start Countdown</button>
      <button @click="endPhoneAFriendEarly()">End Early</button>
    </div>
  </section>
</template>
