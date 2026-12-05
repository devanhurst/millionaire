import { describe, expect, it } from "vitest";
import { defaultSnapshot } from "@/state/defaults";
import { displayState } from "./redact";

function liveGame() {
  const game = defaultSnapshot();
  game.question.question = { ...game.questionStack[0], questionNote: "It's C", answerNote: "Because" };
  game.room.displayKeys = { "host-screen": "secret" };
  game.askTheAudience.votes = { voter: "C" };
  return game;
}

describe("what each display may see", () => {
  it("keeps the answer, notes and later questions from every graphic but the host screen", () => {
    const game = liveGame();
    const shown = displayState(game, "player-screen");
    const question = shown.question.question!;
    expect(question.text).toBe(game.questionStack[0].text);
    expect(question.answers).toEqual(game.questionStack[0].answers);
    expect(question.correctAnswer).toBe("");
    expect(question.fiftyFifty).toBe("");
    expect(question.questionNote).toBe("");
    expect(JSON.stringify(shown.questionStack)).not.toContain(game.questionStack[1].text);
    expect(shown.questionStack.map((q) => q.value)).toEqual(game.questionStack.map((q) => q.value));
    expect(shown.room.displayKeys).toBeNull();
    expect(shown.askTheAudience.votes).toEqual({});
    // The game itself is untouched.
    expect(game.question.question?.correctAnswer).toBe("C");
  });

  it("shows the correct answer once it is revealed", () => {
    const game = liveGame();
    game.question.answerRevealed = true;
    expect(displayState(game, "lower-third").question.question?.correctAnswer).toBe("C");
  });

  it("gives the host screen everything but the keys and ballots", () => {
    const shown = displayState(liveGame(), "host-screen");
    expect(shown.question.question?.correctAnswer).toBe("C");
    expect(shown.question.question?.questionNote).toBe("It's C");
    expect(shown.room.displayKeys).toBeNull();
    expect(shown.askTheAudience.votes).toEqual({});
  });
});
