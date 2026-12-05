// The three-stage dungeon (docs/design/fight-system.md, "Dungeon") as one run: crabs, then a blue elite or a
// formation, then a yellow elite, with lives and cards carried between stages. Free: no wax balls are spent.
// Today's Hunt plays the same run from home; a catch quest pin plays it at the pin (Part D2).
import React, { useRef, useState } from "react";
import type { CorruptedCapsule, GameState } from "../../services/game";
import { DodgeFightScreen } from "./DodgeFightScreen";
import { DUNGEON_LIVES, DUNGEON_STAGES, dungeonStage, livesIntoStage, pickAfter, stageHasGates } from "./dungeon";
import { cardLevel, type Cards, type Enemy } from "./dodgeFightRules";

export function DungeonRun({ id, vessels, lat, lng, state, onState, avatar, onEnd }: {
  /** Keeps each stage's fight apart, e.g. the quest id. */
  id: string;
  /** The city's vessels the elites wear. */
  vessels: readonly string[];
  lat: number; lng: number;
  state: GameState; onState: (s: GameState) => void;
  avatar?: Record<string, unknown> | null;
  /** True after the last stage is won; false when a stage is lost or the player leaves. */
  onEnd: (won: boolean) => void;
}) {
  const [run] = useState<Enemy[][]>(() => Array.from({ length: DUNGEON_STAGES }, (_, i) => dungeonStage(i, vessels, Math.random)));
  const [stage, setStage] = useState({ n: 0, results: [] as boolean[], lives: DUNGEON_LIVES, cards: {} as Cards });
  const stageLives = useRef(DUNGEON_LIVES);
  const stageCards = useRef<Cards>({});

  const capsule: CorruptedCapsule = {
    id: `dungeon-${id}-${stage.n}`, vessel: vessels[stage.n % vessels.length]!, rarity: "common",
    lat, lng, expires_at: new Date(Date.now() + 3_600_000).toISOString(), attempts_left: 3,
  };
  const stageDone = (won: boolean) => {
    if (!won) { onEnd(false); return; }
    const n = stage.n + 1;
    if (n >= DUNGEON_STAGES) { onEnd(true); return; }
    // Restore gives lives back as the next stage starts.
    setStage({ n, results: [...stage.results, true], cards: stageCards.current, lives: livesIntoStage(stageLives.current, stageCards.current) });
  };
  const quit = () => onEnd(false);
  return <DodgeFightScreen key={stage.n} capsule={capsule} state={state} onState={onState} onClose={stageDone} avatar={avatar}
    home={{ onQuit: quit, onBack: quit, index: stage.n, total: DUNGEON_STAGES, results: stage.results,
      stage: { enemies: run[stage.n]!, lives: stage.lives, maxLives: DUNGEON_LIVES, cards: stage.cards, gates: stageHasGates(stage.n) },
      onLives: (lives) => { stageLives.current = lives; },
      onPick: pickAfter(stage.n) ? (card) => { stageCards.current = { ...stageCards.current, [card]: cardLevel(stageCards.current, card) + 1 }; } : undefined }} />;
}
