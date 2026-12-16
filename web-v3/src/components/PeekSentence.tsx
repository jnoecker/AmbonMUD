import type { MouseEvent, ReactNode } from "react";

interface PeekSentenceProps {
  peek: Array<{ direction: string; title: string }>;
  /**
   * When provided, each room name becomes a link-styled button: click walks that
   * way, Shift+Click peeks (same contract as the compass). Omitted → plain text.
   */
  onCommand?: (cmd: string) => void;
}

/**
 * Renders auto-peek entries as a sentence matching the server's telnet line, e.g.
 * "You see The Old Mill to the north, The Riverbank to the south, and The Attic above you."
 * Room names are highlighted (dusty rose) so they stand out from the connective prose.
 */
export function PeekSentence({ peek, onCommand }: PeekSentenceProps) {
  const parts: ReactNode[] = [];
  peek.forEach((p, i) => {
    if (i > 0) {
      parts.push(i === peek.length - 1 ? (peek.length === 2 ? " and " : ", and ") : ", ");
    }
    const where = p.direction === "up" ? "above you" : p.direction === "down" ? "below you" : `to the ${p.direction}`;
    parts.push(
      onCommand ? (
        <button
          key={p.direction}
          type="button"
          className="peek-room-name peek-room-link"
          title={`Go ${p.direction} (Shift+Click to peek)`}
          onClick={(e: MouseEvent) => onCommand(e.shiftKey ? `look ${p.direction}` : p.direction)}
        >
          {p.title}
        </button>
      ) : (
        <span key={p.direction} className="peek-room-name">{p.title}</span>
      ),
      ` ${where}`,
    );
  });
  return <>You see {parts}.</>;
}
