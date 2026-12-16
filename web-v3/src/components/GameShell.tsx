import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PixiCanvas } from "../canvas/PixiCanvas";
import { CombatLog } from "./CombatLog";
import { RoomPanel } from "./RoomPanel";
import { CanvasVitalsHud } from "./CanvasVitalsHud";
import { KioskBar } from "./KioskBar";
import { SkillBar } from "./SkillBar";
import { WorldAtmosphereHud } from "./WorldAtmosphereHud";
import { ExpandRoomIcon } from "./Icons";
import type { CombatLogMessage, CombatTarget, ItemSummary, PopoutPanel, RoomState, SkillSummary, Vitals, WorldEvent, WorldTime, WorldWeather } from "../types";
import type { AudioEngine } from "../hooks/useAudioEngine";

interface GameShellProps {
  connected: boolean;
  hasCharacterProfile: boolean;
  vitals: Vitals;
  room: RoomState;
  exits: Array<[string, string]>;
  serverAssets: Record<string, string>;
  worldTime: WorldTime | null;
  worldWeather: WorldWeather | null;
  worldEvents: WorldEvent[];
  combatLogMessages: CombatLogMessage[];
  combatTarget: CombatTarget | null;
  inCombat: boolean;
  inventory: ItemSummary[];
  quickbarSlots: (SkillSummary | null)[];
  petSkills: SkillSummary[];
  onCastSkill: (skillId: string, cooldownMs: number) => void;
  onQuickbarSwap: (fromIndex: number, toIndex: number) => void;
  onQuickbarAssign: (slotIndex: number, skillId: string) => void;
  onQuickbarClear: (slotIndex: number) => void;
  activePopout: PopoutPanel;
  onCommand: (cmd: string) => void;
  onOpenPanel: (panel: PopoutPanel) => void;
  onOpenTerminal: () => void;
  audio: AudioEngine;
  children?: ReactNode;
  /** Overlay rendered inside the canvas layer (e.g. staff pills near Recall). */
  canvasOverlay?: ReactNode;
  /** New-player cue: pulse the live compass exits until the first step. */
  beckonExits?: boolean;
  /** New-player cue: show the "Ready to explore?" callout beside the compass. */
  showMoveHint?: boolean;
  onDismissMoveHint?: () => void;
}

/** Font-size multiplier so longer room names shrink to fit the sign plaque. */
function signFit(title: string): number {
  const n = title.length;
  if (n <= 12) return 1;
  if (n <= 18) return 0.86;
  if (n <= 26) return 0.72;
  if (n <= 36) return 0.6;
  return 0.5;
}

export function GameShell({
  connected,
  hasCharacterProfile,
  vitals,
  room,
  exits,
  serverAssets,
  worldTime,
  worldWeather,
  worldEvents,
  combatLogMessages,
  combatTarget,
  inCombat,
  inventory,
  quickbarSlots,
  petSkills,
  onCastSkill,
  onQuickbarSwap,
  onQuickbarAssign,
  onQuickbarClear,
  activePopout,
  onCommand,
  onOpenPanel,
  onOpenTerminal,
  audio,
  children,
  canvasOverlay,
  beckonExits = false,
  showMoveHint = false,
  onDismissMoveHint,
}: GameShellProps) {
  const loggedIn = connected && hasCharacterProfile;
  const [signZoom, setSignZoom] = useState(false);
  const signButtonRef = useRef<HTMLButtonElement | null>(null);
  const signZoomRef = useRef<HTMLDivElement | null>(null);

  // Services stack (Help / Social / Mail) auto-collapses to a slim handle at
  // the right edge so it doesn't sit over the minimap. Tapping the handle
  // reveals the icons; they tuck away again after a few seconds of no use.
  // (Desktop gets hover-to-peek via CSS, independent of this state.)
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesCollapseTimer = useRef<number | null>(null);

  const scheduleServicesCollapse = useCallback(() => {
    if (servicesCollapseTimer.current !== null) window.clearTimeout(servicesCollapseTimer.current);
    servicesCollapseTimer.current = window.setTimeout(() => setServicesOpen(false), 3500);
  }, []);

  const openServices = useCallback(() => {
    setServicesOpen(true);
    scheduleServicesCollapse();
  }, [scheduleServicesCollapse]);

  const closeServices = useCallback(() => {
    if (servicesCollapseTimer.current !== null) window.clearTimeout(servicesCollapseTimer.current);
    setServicesOpen(false);
  }, []);

  const openServicePanel = useCallback(
    (panel: PopoutPanel) => {
      onOpenPanel(panel);
      closeServices();
    },
    [onOpenPanel, closeServices],
  );

  useEffect(
    () => () => {
      if (servicesCollapseTimer.current !== null) window.clearTimeout(servicesCollapseTimer.current);
    },
    [],
  );

  // Dismiss the enlarged sign on Escape.
  useEffect(() => {
    if (!signZoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSignZoom(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [signZoom]);

  // Move focus into the sign-zoom dialog while it is open, and hand it back
  // to the sign button on dismiss so keyboard users don't lose their place.
  useEffect(() => {
    if (!signZoom) return;
    signZoomRef.current?.focus();
    const opener = signButtonRef.current;
    return () => opener?.focus();
  }, [signZoom]);

  return (
    <main className="game-shell">
      {/* Canvas fills the shell; all HUD elements are overlays on top of it */}
      <div className="game-canvas-layer">
        <PixiCanvas />
        {canvasOverlay}

        {loggedIn && (
          <>
            {/* HP / MP / Gold — horizontal strip across the top */}
            <CanvasVitalsHud
              vitals={vitals}
              inventory={inventory}
              serverAssets={serverAssets}
              onCommand={onCommand}
              audio={audio}
            />

            {/* Room name — a hand-made wooden sign hung by chains from the branch.
                Skinned: the room_sign_bg art has its own rope + decorations, so we
                just crop it and center the title in the blank plaque. */}
            {room.title !== "-" && serverAssets["room_sign_bg"] && (
              <button
                ref={signButtonRef}
                type="button"
                className="canvas-room-sign canvas-room-sign-skinned"
                onClick={() => setSignZoom(true)}
                title="Enlarge room name"
                aria-label={`Room: ${room.title}. Click to enlarge.`}
              >
                <img className="rsign-art" src={serverAssets["room_sign_bg"]} alt="" aria-hidden="true" />
                <span className="rsign-title" style={{ ["--rsign-fit" as string]: signFit(room.title) }}>{room.title}</span>
              </button>
            )}
            {room.title !== "-" && !serverAssets["room_sign_bg"] && (
              <div className="canvas-room-sign">
                <svg className="sign-chain sign-chain-left" viewBox="0 0 10 20" aria-hidden="true">
                  <ellipse cx="5" cy="5" rx="2.6" ry="4" fill="none" stroke="#6e6450" strokeWidth="1.6" />
                  <ellipse cx="5" cy="13" rx="2.6" ry="4" fill="none" stroke="#6e6450" strokeWidth="1.6" />
                </svg>
                <svg className="sign-chain sign-chain-right" viewBox="0 0 10 20" aria-hidden="true">
                  <ellipse cx="5" cy="5" rx="2.6" ry="4" fill="none" stroke="#6e6450" strokeWidth="1.6" />
                  <ellipse cx="5" cy="13" rx="2.6" ry="4" fill="none" stroke="#6e6450" strokeWidth="1.6" />
                </svg>
                <div className="sign-plank">
                  <h2 className="sign-title">{room.title}</h2>
                  <button
                    type="button"
                    className="sign-expand"
                    aria-label="Expand room details"
                    title="Expand room details"
                    onClick={() => onOpenPanel("room")}
                  >
                    <ExpandRoomIcon className="canvas-room-title-icon" />
                  </button>
                  <svg className="sign-mushroom sign-mushroom-left" viewBox="0 0 20 18" aria-hidden="true">
                    <ellipse cx="10" cy="13" rx="3" ry="4" fill="#efe1bf" />
                    <path d="M2 8 a8 6 0 0 1 16 0 z" fill="#c0392b" />
                    <circle cx="7" cy="6" r="1.4" fill="#f5d9c0" />
                    <circle cx="12.5" cy="5" r="1.1" fill="#f5d9c0" />
                  </svg>
                  <svg className="sign-mushroom sign-mushroom-right" viewBox="0 0 20 18" aria-hidden="true">
                    <ellipse cx="10" cy="13" rx="3" ry="4" fill="#efe1bf" />
                    <path d="M2 8 a8 6 0 0 1 16 0 z" fill="#c0392b" />
                    <circle cx="7" cy="6" r="1.4" fill="#f5d9c0" />
                    <circle cx="12.5" cy="5" r="1.1" fill="#f5d9c0" />
                  </svg>
                </div>
              </div>
            )}

            {/* Combat log — centered above the fight */}
            <CombatLog messages={combatLogMessages} />

            {/* Combat target indicator — top-center */}
            {combatTarget?.targetName && (
              <div className="game-target-hud">
                <span className="game-target-name">{combatTarget.targetName}</span>
                {combatTarget.targetMaxHp != null && combatTarget.targetHp != null && (
                  <div
                    className="game-target-hp-track"
                    role="progressbar"
                    aria-label={`${combatTarget.targetName} health`}
                    aria-valuenow={combatTarget.targetHp}
                    aria-valuemin={0}
                    aria-valuemax={combatTarget.targetMaxHp}
                  >
                    <span
                      className="game-target-hp-fill"
                      style={{ width: `${Math.max(0, Math.min(100, (combatTarget.targetHp / combatTarget.targetMaxHp) * 100))}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* World atmosphere — time / weather */}
            <WorldAtmosphereHud
              worldTime={worldTime}
              worldWeather={worldWeather}
              worldEvents={worldEvents}
            />

            {/* Services stack — Help / Social / Mail, top-right under the minimap.
                Auto-collapses to a slim handle so it doesn't crowd the minimap;
                tap the handle (or hover on desktop) to reveal the widgets. */}
            <nav className={`canvas-hud-stack${servicesOpen ? " is-open" : ""}`} aria-label="Services">
              <button
                type="button"
                className="hud-stack-toggle"
                aria-label={servicesOpen ? "Hide services" : "Show services"}
                aria-expanded={servicesOpen}
                onClick={() => (servicesOpen ? closeServices() : openServices())}
              >
                <span className="hud-stack-toggle-glyph" aria-hidden="true" />
              </button>
              <div className="hud-stack-items" onPointerDown={scheduleServicesCollapse}>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("help")}
                  title="Help"
                  aria-label="Help"
                >
                  {serverAssets["help_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["help_widget"]} alt="" />
                    : <span className="hud-stack-glyph">?</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("chatboard")}
                  title="Chat"
                  aria-label="Chat"
                >
                  {serverAssets["chat_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["chat_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&#9998;</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("whoboard")}
                  title="Who"
                  aria-label="Who's online"
                >
                  {serverAssets["who_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["who_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&#9776;</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("friendsboard")}
                  title="Friends"
                  aria-label="Friends"
                >
                  {serverAssets["friends_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["friends_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&#9829;</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("guildboard")}
                  title="Guild"
                  aria-label="Guild"
                >
                  {serverAssets["guild_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["guild_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&#9884;</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("groupboard")}
                  title="Group"
                  aria-label="Group"
                >
                  {serverAssets["group_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["group_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&#10022;</span>}
                </button>
                <button
                  type="button"
                  className="hud-stack-btn"
                  onClick={() => openServicePanel("mail")}
                  title="Mail"
                  aria-label="Mail"
                >
                  {serverAssets["mail_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["mail_widget"]} alt="" />
                    : <span className="hud-stack-glyph">✉</span>}
                </button>
                {/* Small screens only — desktop reaches the terminal via the
                    dock input under the kiosk row instead. */}
                <button
                  type="button"
                  className="hud-stack-btn hud-stack-btn-terminal"
                  onClick={() => { onOpenTerminal(); closeServices(); }}
                  title="Terminal"
                  aria-label="Terminal"
                >
                  {serverAssets["terminal_widget"]
                    ? <img aria-hidden="true" className="hud-stack-img" src={serverAssets["terminal_widget"]} alt="" />
                    : <span className="hud-stack-glyph">&gt;_</span>}
                </button>
              </div>
            </nav>

            {/* Flee — only during combat */}
            {inCombat && (
              <button
                type="button"
                className="canvas-flee-btn"
                onClick={() => onCommand("flee")}
                title="Flee from combat"
                aria-label="Flee from combat"
              >
                Flee
              </button>
            )}
          </>
        )}
      </div>

      {/* Room description + action dock share one continuous background. */}
      {loggedIn && (
        <div
          className="bottom-stack"
          style={serverAssets["room_panel_bg"] ? { ["--room-bg" as string]: `url("${serverAssets["room_panel_bg"]}")` } : undefined}
        >
          <RoomPanel
            room={room}
            exits={exits}
            serverAssets={serverAssets}
            loggedIn={loggedIn}
            onCommand={onCommand}
            beckonExits={beckonExits}
            showMoveHint={showMoveHint}
            onDismissMoveHint={onDismissMoveHint}
          />

          {/* Kiosks (out of combat) / skill bar (in combat). The command input
              now lives in the Terminal overlay. */}
          <div className="action-dock">
            {inCombat ? (
              <SkillBar
                quickbarSlots={quickbarSlots}
                petSkills={petSkills}
                onCastSkill={onCastSkill}
                onQuickbarSwap={onQuickbarSwap}
                onQuickbarAssign={onQuickbarAssign}
                onQuickbarClear={onQuickbarClear}
              />
            ) : (
              <KioskBar
                serverAssets={serverAssets}
                activePopout={activePopout}
                onOpenPanel={onOpenPanel}
              />
            )}
          </div>

          {/* Desktop only — focusing this summons the terminal overlay, which
              carries the session-long server log. CSS hides it on small
              screens, where the services stack hosts the terminal instead.
              Styled as a parchment slip with the quill resting on its right
              edge — the same parchment art and quill placement as the
              terminal it summons. */}
          <div
            className={`terminal-dock${serverAssets["terminal_parchment_bg"] ? " terminal-dock-skinned" : ""}`}
            style={serverAssets["terminal_parchment_bg"]
              ? { ["--terminal-parchment" as string]: `url("${serverAssets["terminal_parchment_bg"]}")` }
              : undefined}
          >
            <input
              type="text"
              className="terminal-dock-input"
              value=""
              readOnly
              placeholder="Inscribe a command…"
              aria-label="Open terminal"
              onFocus={onOpenTerminal}
              onChange={() => undefined}
            />
            <span className="terminal-dock-glyph" aria-hidden="true">
              {serverAssets["desk_quill"]
                ? <img src={serverAssets["desk_quill"]} alt="" className="terminal-dock-quill-img" />
                : "✒"}
            </span>
          </div>
        </div>
      )}

      {/* Enlarged, static view of the room sign — click anywhere / Esc to close. */}
      {signZoom && room.title !== "-" && serverAssets["room_sign_bg"] && (
        <div
          ref={signZoomRef}
          className="sign-zoom-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Room: ${room.title}`}
          tabIndex={-1}
          onClick={() => setSignZoom(false)}
        >
          <div className="sign-zoom">
            <img className="rsign-art" src={serverAssets["room_sign_bg"]} alt="" aria-hidden="true" />
            <span className="rsign-title" style={{ ["--rsign-fit" as string]: signFit(room.title) }}>{room.title}</span>
          </div>
        </div>
      )}

      {children}
    </main>
  );
}
