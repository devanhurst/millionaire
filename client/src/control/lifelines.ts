import type { Lifeline } from "@/types";
import fiftyFifty from "@/assets/images/lifelines/fifty-fifty.png";
import fiftyFiftyUsed from "@/assets/images/lifelines/fifty-fifty-used.png";
import phoneAFriend from "@/assets/images/lifelines/phone-a-friend.png";
import phoneAFriendUsed from "@/assets/images/lifelines/phone-a-friend-used.png";
import askTheAudience from "@/assets/images/lifelines/ask-the-audience.png";
import askTheAudienceUsed from "@/assets/images/lifelines/ask-the-audience-used.png";
import { useAskTheAudience, useFiftyFifty, usePhoneAFriend } from "@/state/actions";

export interface LifelineInfo {
  id: Lifeline;
  label: string;
  image: string;
  usedImage: string;
  shortcut: string;
  play: () => void;
}

export const LIFELINES: LifelineInfo[] = [
  { id: "fifty-fifty", label: "50:50", image: fiftyFifty, usedImage: fiftyFiftyUsed, shortcut: "1", play: useFiftyFifty },
  { id: "phone-a-friend", label: "Phone-a-Friend", image: phoneAFriend, usedImage: phoneAFriendUsed, shortcut: "2", play: usePhoneAFriend },
  { id: "ask-the-audience", label: "Ask the Audience", image: askTheAudience, usedImage: askTheAudienceUsed, shortcut: "3", play: useAskTheAudience },
];
