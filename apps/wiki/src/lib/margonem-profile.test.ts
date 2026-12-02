import { describe, expect, it } from "vitest";
import {
  parseMargonemProfileLink,
  parseProfileCharacters,
} from "./margonem-profile";

describe("margonem profile link", () => {
  it("reads the account and the linked character", () => {
    expect(
      parseMargonemProfileLink(
        "https://www.margonem.pl/profile/view,9779005#char_159,gordion",
      ),
    ).toEqual({ accountId: 9779005, characterId: 159 });
  });

  it("leaves the character open when the link names none", () => {
    expect(
      parseMargonemProfileLink("margonem.pl/profile/view,9779005"),
    ).toEqual({ accountId: 9779005, characterId: null });
  });

  it("rejects links that are not profiles", () => {
    expect(
      parseMargonemProfileLink("https://www.margonem.pl/guilds/view,1"),
    ).toBeNull();
  });
});

const row = (attributes: string, profession: string) => `
  <li ${attributes} class="char-row " tabindex="0">
    <span class="character-name">ignored</span>
    <input type="hidden" class="chlvl" value="1" />
    <input type="hidden" class="chprof" value="${profession}" />
  </li>`;

describe("margonem profile characters", () => {
  it("lists every character the profile page shows", () => {
    const html = [
      row(
        'data-nick="Ala &amp; Kot" data-lvl="307" data-world="#gordion" data-id="159"',
        "t",
      ),
      row(
        'data-nick="Bez profesji" data-lvl="20" data-world="#gordion" data-id="7"',
        "",
      ),
      row(
        'data-nick="Druga" data-lvl="83" data-world="#tempest" data-id="142095"',
        "m",
      ),
    ].join("");

    expect(parseProfileCharacters(html)).toEqual([
      {
        id: 159,
        nick: "Ala & Kot",
        level: 307,
        profession: "t",
        world: "gordion",
      },
      {
        id: 142095,
        nick: "Druga",
        level: 83,
        profession: "m",
        world: "tempest",
      },
    ]);
  });
});
