import { describe, expect, it } from "vitest";
import { defaultSnapshot } from "@/state/defaults";
import { displayState } from "./redact";

function liveGame() {
  const game = defaultSnapshot();
  game.question.question = { ...game.questionStack[0], questionNote: "It's C", answerNote: "Because" };
  game.room.hostKey = "secret";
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
    expect(shown.room.hostKey).toBeNull();
    expect(shown.askTheAudience.votes).toEqual({});
    // The game itself is untouched.
    expect(game.question.question?.correctAnswer).toBe("C");
  });

  it("shows the correct answer once it is revealed", () => {
    const game = liveGame();
    game.question.answerRevealed = true;
    expect(displayState(game, "lower-third").question.question?.correctAnswer).toBe("C");
  });

  it("shows a switched question's old answer once revealed, and never the alternates", () => {
    const game = liveGame();
    game.fallbackStack = game.questionStack;
    game.question.switchPhase = "placed";
    expect(displayState(game, "lower-third").question.question?.correctAnswer).toBe("");
    game.question.switchPhase = "revealed";
    expect(displayState(game, "lower-third").question.question?.correctAnswer).toBe("C");
    game.question.switchPhase = "switched";
    expect(displayState(game, "lower-third").question.question?.correctAnswer).toBe("");
    expect(displayState(game, "lower-third").fallbackStack).toEqual([]);
  });

  it("keeps the answer from the host screen once the host is asked, until the reveal", () => {
    const game = liveGame();
    game.questionStack[0].answerNote = "Because";
    game.question.lifelinesUsed = [{ id: "host", kind: "ask-the-host" }];
    const expectHidden = () => {
      const shown = displayState(game, "host-screen");
      for (const question of [shown.question.question!, shown.questionStack[0]]) {
        expect(question).toMatchObject({ correctAnswer: "", fiftyFifty: "", answerNote: "" });
      }
      expect(shown.question.question?.questionNote).toBe("It's C");
    };
    expectHidden();
    game.question.lockedAnswer = "C";
    expectHidden();
    game.question.lockedAnswer = null;
    game.question.walkedAway = true;
    expectHidden();
    game.question.answerRevealed = true;
    expect(displayState(game, "host-screen").question.question).toMatchObject({ correctAnswer: "C", answerNote: "Because" });
  });

  it("gives the host screen everything but the keys and ballots", () => {
    const shown = displayState(liveGame(), "host-screen");
    expect(shown.question.question?.correctAnswer).toBe("C");
    expect(shown.question.question?.questionNote).toBe("It's C");
    expect(shown.room.hostKey).toBeNull();
    expect(shown.askTheAudience.votes).toEqual({});
  });
});

describe("what each display may see of Fastest Finger", () => {
  function fastestFinger() {
    const game = defaultSnapshot();
    game.audience.roster = [{ id: "secret-id", name: "ANN", online: true }];
    Object.assign(game.fastestFinger, {
      phase: "order",
      revealed: 2,
      roundId: "r1",
      contestants: ["secret-id"],
      question: game.fastestFinger.questions[0],
      players: [{ id: "secret-id", name: "ANN" }],
      responses: { "secret-id": { answer: ["D", "B", "A", "C"], ms: 5460 } },
    });
    return game;
  }

  it("shows no display the members' Hackbox ids", () => {
    for (const graphic of ["lower-third", "host-screen"]) {
      const shown = displayState(fastestFinger(), graphic);
      expect(JSON.stringify(shown)).not.toContain("secret-id");
      expect(shown.fastestFinger.players).toEqual([{ id: "seat-1", name: "ANN" }]);
    }
  });

  it("keeps the order and answers from the graphics until they are revealed", () => {
    const game = fastestFinger();
    const shown = displayState(game, "lower-third").fastestFinger;
    expect(shown.question?.order).toEqual(["D", "B"]);
    expect(shown.responses).toEqual({});
    expect(shown.questions).toEqual([]);

    game.fastestFinger.phase = "board";
    const board = displayState(game, "lower-third").fastestFinger;
    expect(board.question?.order).toEqual(["D", "B", "A", "C"]);
    expect(board.responses).toEqual({ "seat-1": { answer: ["D", "B", "A", "C"], ms: 5460 } });
  });

  it("gives the host screen the whole order and the notes", () => {
    const shown = displayState(fastestFinger(), "host-screen").fastestFinger;
    expect(shown.question?.order).toEqual(["D", "B", "A", "C"]);
    expect(shown.question?.note).not.toBe("");
  });
});
