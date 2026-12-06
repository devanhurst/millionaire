import { describe, expect, it } from "vitest";
import { defaultSnapshot } from "@/state/defaults";
import { audienceScreen, choiceValue, FASTEST_FINGER_EVENT, parseChoice, parseOrder } from "./hackboxScreens";

const components = (screen: ReturnType<typeof audienceScreen>) => screen.ui.main.components as { type: string; props: any }[];

describe("the audience's phone screens", () => {
  it("welcomes a member by name and tells them what's next", () => {
    const game = defaultSnapshot();
    game.audience.roster = [{ id: "phone", name: "ANN", online: true }];
    const [text] = components(audienceScreen(game, "phone"));
    expect(text.props.text).toContain("Welcome to the audience, ANN!");
    expect(text.props.text).toContain("Stand by for **Ask the Audience**");
    expect(text.props.text).not.toContain("Fastest Finger");

    game.fastestFinger.contestants = ["phone"];
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("You're in **Fastest Finger First**");
  });

  it("warns the audience the question is coming when the lifeline is played", () => {
    const game = defaultSnapshot();
    game.askTheAudience.roomCodeRevealed = true;
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("the question is about to appear");
  });

  it("shows the question and its choices while voting, then thanks a voter", () => {
    const game = defaultSnapshot();
    game.question.question = game.questionStack[0];
    Object.assign(game.askTheAudience, { voting: true, voteId: "v1" });
    const [text, choices] = components(audienceScreen(game, "phone"));
    expect(text.props.text).toBe(game.questionStack[0].text);
    expect(choices.props.choices.map((choice: { value: string }) => choice.value)).toEqual(["v1:A", "v1:B", "v1:C", "v1:D"]);
    expect(JSON.stringify(choices)).not.toContain("correct");

    game.askTheAudience.votes = { phone: "B" };
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("**Vote received!** You voted **B:**");
    expect(components(audienceScreen(game, "other"))).toHaveLength(2);

    game.askTheAudience.voting = false;
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("Voting has closed");
  });

  it("reads back a choice and rejects anything else", () => {
    expect(parseChoice(choiceValue("v1", "C"))).toEqual({ voteId: "v1", answer: "C" });
    for (const bad of ["v1:E", "C", ":C", 3, null]) expect(parseChoice(bad)).toBeNull();
  });
});

describe("the Fastest Finger phone screens", () => {
  const round = () => {
    const game = defaultSnapshot();
    Object.assign(game.fastestFinger, {
      phase: "answering",
      roundId: "r1",
      question: game.fastestFinger.questions[0],
      contestants: ["phone", "other"],
      players: [
        { id: "phone", name: "ANN" },
        { id: "other", name: "BEN" },
      ],
    });
    return game;
  };

  it("gives players a keypad that sends the taps in order, and others none", () => {
    const game = round();
    const [text, keypad] = components(audienceScreen(game, "phone"));
    expect(text.props.text).toBe(game.fastestFinger.questions[0].text);
    expect(keypad.props.event).toBe(FASTEST_FINGER_EVENT);
    expect(keypad.props.multiSelect).toBe(true);
    expect(keypad.props.choices.map((choice: { value: string }) => choice.value)).toEqual(["r1:A", "r1:B", "r1:C", "r1:D"]);
    const sent = JSON.stringify(audienceScreen(game, "phone"));
    expect(sent).not.toContain('"order"');
    expect(sent).not.toContain(game.fastestFinger.questions[0].note);

    const watching = components(audienceScreen(game, "stranger"));
    expect(watching).toHaveLength(1);
    expect(watching[0].props.text).toContain("being played");
  });

  it("confirms an answer, then tells each player how they did", () => {
    const game = round();
    game.fastestFinger.responses = {
      phone: { answer: ["D", "B", "A", "C"], ms: 5460 },
      other: { answer: ["A", "B", "C", "D"], ms: 3000 },
    };
    const confirmed = components(audienceScreen(game, "phone"))[0].props.text;
    expect(confirmed).toContain("**Answer received!**");
    expect(confirmed).toContain("**D, B, A, C** in 5.46");

    Object.assign(game.fastestFinger, { phase: "results", winnerShown: true });
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("**You won!**");
    const lost = components(audienceScreen(game, "other"))[0].props.text;
    expect(lost).toContain("You didn't win this time");
    expect(lost).toContain("The correct order was **D, B, A, C**");
    expect(lost).toContain("Stand by for **Ask the Audience**");
  });

  it("warns players the question is coming, then the answers", () => {
    const game = round();
    Object.assign(game.fastestFinger, { phase: "rules", question: null, roundId: null });
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("the question is about to be revealed");

    Object.assign(game.fastestFinger, { phase: "question", question: game.fastestFinger.questions[0], roundId: "r1" });
    expect(components(audienceScreen(game, "phone"))[1].props.text).toContain("the answers are about to appear");
  });

  it("keeps the winner on the hot seat for the rest of the game", () => {
    const game = round();
    Object.assign(game.fastestFinger, { phase: "idle", hotSeat: "phone" });
    game.question.question = game.questionStack[0];
    Object.assign(game.askTheAudience, { voting: true, voteId: "v1" });
    const screen = audienceScreen(game, "phone");
    expect(components(screen)).toHaveLength(1);
    expect(components(screen)[0].props.text).toContain("You're in the hot seat");
    expect(components(audienceScreen(game, "other"))).toHaveLength(2);
  });

  it("reads back an order and rejects anything else", () => {
    expect(parseOrder(["r1:D", "r1:B", "r1:A", "r1:C"])).toEqual({ roundId: "r1", answer: ["D", "B", "A", "C"] });
    for (const bad of [[], ["r1:D", "r2:B"], ["r1:E"], "r1:D", null]) expect(parseOrder(bad)).toBeNull();
  });
});
