interface MoveHintProps {
  /** A direction the player can actually walk from here, used in the typed example. */
  exampleDir: string;
  onDismiss: () => void;
}

/**
 * First-steps coach mark: a small callout beside the compass telling a brand-new
 * player how to leave the room. Shown only until the character first changes
 * rooms (or the player dismisses it); App decides when it is due.
 */
export function MoveHint({ exampleDir, onDismiss }: MoveHintProps) {
  return (
    <div className="move-hint" role="status">
      <p className="move-hint-title">Ready to explore?</p>
      <p className="move-hint-body move-hint-body-long">
        Click a glowing direction on the compass to walk that way, or click a room on the map.
        You can also type <kbd className="move-hint-cmd">{exampleDir}</kbd>.
      </p>
      <p className="move-hint-body move-hint-body-short">
        Tap a glowing direction on the compass to walk, or type <kbd className="move-hint-cmd">{exampleDir}</kbd>.
      </p>
      <button type="button" className="move-hint-dismiss" onClick={onDismiss}>
        Got it
      </button>
    </div>
  );
}
