import { describe, expect, it } from "vitest";
import { defaultSnapshot } from "@/state/defaults";
import { audienceScreen, choiceValue, parseChoice } from "./hackboxScreens";

const components = (screen: ReturnType<typeof audienceScreen>) => screen.ui.main.components as { type: string; props: any }[];

describe("the audience's phone screens", () => {
  it("welcomes the audience until a vote opens", () => {
    const [text] = components(audienceScreen(defaultSnapshot(), "phone"));
    expect(text.props.text).toContain("Welcome");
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
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("You voted **B**");
    expect(components(audienceScreen(game, "other"))).toHaveLength(2);

    game.askTheAudience.voting = false;
    expect(components(audienceScreen(game, "phone"))[0].props.text).toContain("Voting has closed");
  });

  it("reads back a choice and rejects anything else", () => {
    expect(parseChoice(choiceValue("v1", "C"))).toEqual({ voteId: "v1", answer: "C" });
    for (const bad of ["v1:E", "C", ":C", 3, null]) expect(parseChoice(bad)).toBeNull();
  });
});
