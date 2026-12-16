import { describe, expect, test } from "bun:test";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PeekSentence } from "../src/components/PeekSentence";
import { RoomExitsCompass } from "../src/components/RoomExitsCompass";
import { RoomPanel } from "../src/components/RoomPanel";
import type { RoomState } from "../src/types";

const peek = [
  { direction: "east", title: "The Endless Starry Void" },
  { direction: "up", title: "The Attic" },
];

const room: RoomState = {
  id: "academy:cabin",
  title: "A Cozy Cabin",
  description: "A fire crackles in the hearth.",
  exits: { east: "academy:void" },
  mapX: 0,
  mapY: 0,
  peek: [peek[0]],
};

type LinkProps = { className: string; onClick: (e: { shiftKey: boolean }) => void };

/** Pull the room-name link elements out of a rendered PeekSentence tree. */
function peekLinks(onCommand: (cmd: string) => void): Array<ReactElement<LinkProps>> {
  const tree = PeekSentence({ peek, onCommand }) as ReactElement<{ children: unknown[] }>;
  const parts = tree.props.children[1] as unknown[];
  return parts.filter(
    (p): p is ReactElement<LinkProps> => typeof p === "object" && p !== null && "props" in p,
  );
}

describe("peek sentence room names", () => {
  test("are clickable links when a command handler is supplied", () => {
    const html = renderToStaticMarkup(<PeekSentence peek={peek} onCommand={() => {}} />);
    expect(html).toContain("<button");
    expect(html).toContain("peek-room-link");
    expect(html).toContain("The Endless Starry Void</button> to the east");
    expect(html).toContain("The Attic</button> above you");
  });

  test("stay plain text without a command handler", () => {
    const html = renderToStaticMarkup(<PeekSentence peek={peek} />);
    expect(html).not.toContain("<button");
    expect(html).toContain('<span class="peek-room-name">The Endless Starry Void</span>');
  });

  test("click walks that way; Shift+Click peeks", () => {
    const sent: string[] = [];
    const [east, up] = peekLinks((cmd) => sent.push(cmd));
    east.props.onClick({ shiftKey: false });
    east.props.onClick({ shiftKey: true });
    up.props.onClick({ shiftKey: false });
    expect(sent).toEqual(["east", "look east", "up"]);
  });
});

describe("compass beckon", () => {
  const exits: Array<[string, string]> = [["east", "academy:void"]];

  test("pulses only the live exits while beckoning", () => {
    const html = renderToStaticMarkup(
      <RoomExitsCompass exits={exits} serverAssets={{}} onCommand={() => {}} beckon />,
    );
    expect(html.match(/compass-btn-beckon/g)?.length).toBe(1);
    expect(html).toMatch(/compass-dir-east compass-btn-beckon/);
  });

  test("is off by default", () => {
    const html = renderToStaticMarkup(
      <RoomExitsCompass exits={exits} serverAssets={{}} onCommand={() => {}} />,
    );
    expect(html).not.toContain("compass-btn-beckon");
  });
});

describe("first-steps callout", () => {
  const exits: Array<[string, string]> = [["east", "academy:void"]];

  test("appears beside the compass with a real exit as the typed example", () => {
    const html = renderToStaticMarkup(
      <RoomPanel room={room} exits={exits} serverAssets={{}} loggedIn onCommand={() => {}} showMoveHint />,
    );
    expect(html).toContain("Ready to explore?");
    expect(html).toContain('<kbd class="move-hint-cmd">east</kbd>');
    expect(html).toContain('role="status"');
  });

  test("is hidden unless requested", () => {
    const html = renderToStaticMarkup(
      <RoomPanel room={room} exits={exits} serverAssets={{}} loggedIn onCommand={() => {}} />,
    );
    expect(html).not.toContain("Ready to explore?");
  });

  test("is skipped in a room with no exits", () => {
    const html = renderToStaticMarkup(
      <RoomPanel room={{ ...room, exits: {} }} exits={[]} serverAssets={{}} loggedIn onCommand={() => {}} showMoveHint />,
    );
    expect(html).not.toContain("Ready to explore?");
  });

  test("room panel's peek names walk too", () => {
    const html = renderToStaticMarkup(
      <RoomPanel room={room} exits={exits} serverAssets={{}} loggedIn onCommand={() => {}} />,
    );
    expect(html).toContain("peek-room-link");
  });
});
