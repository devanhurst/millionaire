<script setup lang="ts">
// An answer's "◆ A: answer" label, centred on its lozenge: the diamond is
// drawn rather than typed, so it doesn't depend on a fallback font's glyph,
// and the letter and answer have their capitals centred, not their line boxes.
//
// Sizes and spacing come from CSS variables set by the parent:
//   --inset          from the lozenge's left point to the diamond
//   --diamond-width, --diamond-height
//   --diamond-gap    between the diamond and the letter
//   --letter-size, --letter-width (the letter's box, so answers line up)
//   --letter-gap     between the letter and the answer
//   --text-size
//   --mark-colour    the diamond and letter; --text-colour the answer
withDefaults(defineProps<{ letter: string; answer: string; squeeze?: number }>(), { squeeze: 0.9 });
</script>

<template>
  <div class="answer-label">
    <span class="diamond" />
    <span class="letter">{{ letter }}:</span>
    <span class="text" :style="{ transform: `scale(${squeeze}, 1)` }">{{ answer }}</span>
  </div>
</template>

<style scoped>
.answer-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  padding-left: var(--inset, 20px);
  font-family: "Conduit";
  white-space: nowrap;
}

.diamond {
  flex-shrink: 0;
  width: var(--diamond-width, 30px);
  height: var(--diamond-height, 24px);
  margin-right: var(--diamond-gap, 0px);
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  background: var(--mark-colour, #f39b1c);
}

/* Conduit's capitals fill its ascent (0.63em) over a 0.23em descent, so
   centring the line box leaves them 0.115em high: this drops them back. */
.letter,
.text {
  flex-shrink: 0;
  line-height: 1;
  position: relative;
  top: 0.115em;
}

.letter {
  min-width: var(--letter-width, 0px);
  margin-right: var(--letter-gap, 0px);
  color: var(--mark-colour, #f39b1c);
  font-size: var(--letter-size, 55px);
}

.text {
  color: var(--text-colour, white);
  font-size: var(--text-size, 60px);
  letter-spacing: -1px;
  transform-origin: left;
}
</style>
