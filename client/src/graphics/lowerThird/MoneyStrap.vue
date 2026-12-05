<script setup lang="ts">
defineProps<{ value: string }>();
</script>

<template>
  <div class="money-strap">
    <div class="money-strap--text-container">
      <div class="money-strap--diamond">◆</div>
      <div class="money-strap--text">{{ value }}</div>
      <div class="money-strap--diamond">◆</div>
    </div>
  </div>
</template>

<style scoped>
.money-strap {
  background-image: url("../../assets/images/lozenges/money-strap.png");
  background-repeat: no-repeat;
  height: 173px;
  display: flex;
  flex-direction: row;
  justify-content: center;
}

.money-strap--text-container {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.money-strap--diamond {
  color: #f4c584;
  font-size: 30px;
  margin-inline: 40px;
  margin-bottom: 3px;
  text-shadow:
    0px 0px 10px #f4c584,
    0px 0px 10px #f4c584,
    0px 0px 10px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 30px #f4c584,
    0px 0px 30px #f4c584;
}

.money-strap--text {
  font-family: "Copperplate";
  font-size: 128px;
  letter-spacing: 4px;
  color: #eda850;
  text-shadow:
    0 0 6px rgb(0 0 0 / 55%),
    0 0 14px rgb(243 155 28 / 45%);
}
</style>
