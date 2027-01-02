import { computed } from "vue";
import type { Lifeline } from "@/types";
import { state } from "@/state/store";
import fiftyFifty from "@/assets/images/lifelines/fifty-fifty.png";
import fiftyFiftyUsed from "@/assets/images/lifelines/fifty-fifty-used.png";
import phoneAFriend from "@/assets/images/lifelines/phone-a-friend.png";
import phoneAFriendUsed from "@/assets/images/lifelines/phone-a-friend-used.png";
import askTheAudience from "@/assets/images/lifelines/ask-the-audience.png";
import askTheAudienceUsed from "@/assets/images/lifelines/ask-the-audience-used.png";
import switchTheQuestion from "@/assets/images/lifelines/switch-the-question.svg";
import switchTheQuestionUsed from "@/assets/images/lifelines/switch-the-question-used.svg";
import askTheHost from "@/assets/images/lifelines/ask-the-host.svg";
import askTheHostUsed from "@/assets/images/lifelines/ask-the-host-used.svg";
import doubleDip from "@/assets/images/lifelines/double-dip.svg";
import doubleDipUsed from "@/assets/images/lifelines/double-dip-used.svg";
import { translate } from "@/i18n";
import { useAskTheAudience, useAskTheHost, useDoubleDip, useFiftyFifty, usePhoneAFriend, useSwitchTheQuestion } from "@/state/actions";

export interface LifelineInfo {
  id: string;
  kind: Lifeline;
  // Numbered when the show has more than one of its kind.
  label: string;
  image: string;
  usedImage: string;
  // Its place in the list.
  shortcut: string;
  held: boolean;
  inGame: boolean;
  used: boolean;
  play: () => void;
}

const KINDS: Record<Lifeline, { image: string; usedImage: string; play: (id: string) => void }> = {
  "fifty-fifty": { image: fiftyFifty, usedImage: fiftyFiftyUsed, play: useFiftyFifty },
  "phone-a-friend": { image: phoneAFriend, usedImage: phoneAFriendUsed, play: usePhoneAFriend },
  "ask-the-audience": { image: askTheAudience, usedImage: askTheAudienceUsed, play: useAskTheAudience },
  "ask-the-host": { image: askTheHost, usedImage: askTheHostUsed, play: useAskTheHost },
  "switch-the-question": { image: switchTheQuestion, usedImage: switchTheQuestionUsed, play: useSwitchTheQuestion },
  "double-dip": { image: doubleDip, usedImage: doubleDipUsed, play: useDoubleDip },
};

// The lifelines this show uses, in the game or not.
export const availableLifelines = computed<LifelineInfo[]>(() => {
  const slots = state.settings.lifelines;
  return slots.map(({ id, kind, held }, index) => {
    const name = translate(`lifelines.name.${kind}`);
    const same = slots.filter((slot) => slot.kind === kind);
    return {
      id,
      kind,
      label: same.length > 1 ? `${name} ${same.findIndex((slot) => slot.id === id) + 1}` : name,
      image: KINDS[kind].image,
      usedImage: KINDS[kind].usedImage,
      shortcut: String(index + 1),
      held,
      inGame: !state.game.lifelinesOut.includes(id),
      used: state.game.lifelinesUsed.includes(id),
      play: () => KINDS[kind].play(id),
    };
  });
});

// The lifelines in this game, used or not.
export const enabledLifelines = computed(() => availableLifelines.value.filter(({ inGame }) => inGame));
