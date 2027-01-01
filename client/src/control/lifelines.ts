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
import { translate } from "@/i18n";
import { useAskTheAudience, useAskTheHost, useFiftyFifty, usePhoneAFriend, useSwitchTheQuestion } from "@/state/actions";

export interface LifelineInfo {
  id: Lifeline;
  readonly label: string;
  image: string;
  usedImage: string;
  shortcut: string;
  play: () => void;
}

export const LIFELINES: LifelineInfo[] = [
  { id: "fifty-fifty", get label() { return translate("lifelines.name.fifty-fifty"); }, image: fiftyFifty, usedImage: fiftyFiftyUsed, shortcut: "1", play: useFiftyFifty },
  { id: "phone-a-friend", get label() { return translate("lifelines.name.phone-a-friend"); }, image: phoneAFriend, usedImage: phoneAFriendUsed, shortcut: "2", play: usePhoneAFriend },
  { id: "ask-the-audience", get label() { return translate("lifelines.name.ask-the-audience"); }, image: askTheAudience, usedImage: askTheAudienceUsed, shortcut: "3", play: useAskTheAudience },
  { id: "ask-the-host", get label() { return translate("lifelines.name.ask-the-host"); }, image: askTheHost, usedImage: askTheHostUsed, shortcut: "4", play: useAskTheHost },
  { id: "switch-the-question", get label() { return translate("lifelines.name.switch-the-question"); }, image: switchTheQuestion, usedImage: switchTheQuestionUsed, shortcut: "5", play: useSwitchTheQuestion },
];

// The lifelines this show uses, in the game or not.
export const availableLifelines = computed(() => LIFELINES.filter(({ id }) => state.settings.lifelinesAvailable[id]));

// The lifelines in this game, used or not.
export const enabledLifelines = computed(() => LIFELINES.filter(({ id }) => state.game.lifelinesEnabled[id]));
