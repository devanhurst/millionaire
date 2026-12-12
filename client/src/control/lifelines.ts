import type { Lifeline } from "@/types";
import fiftyFifty from "@/assets/images/lifelines/fifty-fifty.png";
import fiftyFiftyUsed from "@/assets/images/lifelines/fifty-fifty-used.png";
import phoneAFriend from "@/assets/images/lifelines/phone-a-friend.png";
import phoneAFriendUsed from "@/assets/images/lifelines/phone-a-friend-used.png";
import askTheAudience from "@/assets/images/lifelines/ask-the-audience.png";
import askTheAudienceUsed from "@/assets/images/lifelines/ask-the-audience-used.png";
import { translate } from "@/i18n";
import { useAskTheAudience, useFiftyFifty, usePhoneAFriend } from "@/state/actions";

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
];
