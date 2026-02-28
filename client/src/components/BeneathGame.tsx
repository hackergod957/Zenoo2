import { useEffect, useRef, useState, useCallback } from "react";

// ---- Types ----
type GameState = "menu" | "intro" | "playing" | "dialogue" | "levelComplete" | "gameOver" | "victory";

interface Vec2 { x: number; y: number; }
interface Rect { x: number; y: number; w: number; h: number; }

interface Platform extends Rect {
  type: "stone" | "moss" | "crumbling" | "moving";
  moveDir?: number;
  moveRange?: number;
  moveOrigin?: number;
  crumble?: number;
}

interface Collectible {
  x: number; y: number; radius: number;
  collected: boolean;
  storyIndex: number;
  glowPhase: number;
}

interface Enemy {
  x: number; y: number; w: number; h: number;
  dir: number; speed: number;
  patrolLeft: number; patrolRight: number;
  vy: number; onGround: boolean;
  opacity: number;
}

interface Portal { x: number; y: number; w: number; h: number; active: boolean; phase: number; }

interface DialogueLine { speaker: string; text: string; }

interface Level {
  width: number; height: number;
  spawnX: number; spawnY: number;
  platforms: Platform[];
  collectibles: Collectible[];
  enemies: Enemy[];
  portal: Portal;
  bgColor: [string, string];
  ambientParticles: { x: number; y: number; vy: number; alpha: number; size: number }[];
  introDialogue: DialogueLine[];
  exitDialogue: DialogueLine[];
}

// ---- Story Pages ----
const STORY_PAGES: string[] = [
  "Day 1 — I found the shaft today. Hidden beneath the old manor's cellar. The stone steps descend into impossible darkness.",
  "Day 3 — There are markings on the walls. Not any script I recognize. The air down here is strangely... warm.",
  "Day 7 — I can hear something moving deeper in. Rhythmic. Like breathing. I told myself it's just the earth settling.",
  "Day 12 — The city is vast. Entire streets preserved under centuries of stone. But who lived here? And why did they leave?",
  "Day 15 — I found their records. They didn't leave. They went deeper. Willingly. Following something they called 'The Hum'.",
  "Day 18 — The Hum. I hear it now. Low, resonant, beautiful. I understand why they followed it. I almost want to follow too.",
  "Day 21 — The deeper I go, the warmer it gets. The shadows move here. Not like shadows should. They have shapes. Eyes.",
  "Day 25 — The last researcher's journal ends mid-sentence. '...and I finally understand. Beneath the surface, there is no—'",
  "FINAL — It's not a place. It never was a place. Beneath the surface of everything — thought, stone, reality — something waits. Ancient. Patient. And it knows I'm here.",
];

// ---- Level Dialogue ----
const LEVEL_INTROS: DialogueLine[][] = [
  [
    { speaker: "MIRA", text: "My lantern barely cuts through this dark. The shaft goes deeper than the blueprints show." },
    { speaker: "MIRA", text: "Collect the research pages. Understand what happened here before me." },
  ],
  [
    { speaker: "MIRA", text: "A city. An entire city, buried alive. The architecture is... wrong. The angles don't add up." },
    { speaker: "MIRA", text: "The shadow things are more active here. They don't attack... they observe." },
  ],
  [
    { speaker: "MIRA", text: "I can feel it now. The Hum. It vibrates in my chest, in my teeth." },
    { speaker: "MIRA", text: "This is the deepest chamber. Whatever the researchers found — I need to see it for myself." },
  ],
];

const LEVEL_EXITS: DialogueLine[][] = [
  [
    { speaker: "MIRA", text: "There's a passage going further down. The warmth grows stronger." },
    { speaker: "MIRA", text: "I should turn back. I won't." },
  ],
  [
    { speaker: "MIRA", text: "The shadows parted to let me through. That's... not reassuring." },
    { speaker: "MIRA", text: "Almost there. The final chamber awaits." },
  ],
  [
    { speaker: "MIRA", text: "I see it now. The source of The Hum. It was never below the city." },
    { speaker: "MIRA", text: "It was below everything. Below thought itself. And it has been waiting for someone to look." },
    { speaker: "???", text: "...we see you too." },
  ],
];

// ---- Level Builder ----
function buildLevel(idx: number): Level {
  if (idx === 0) {
    const platforms: Platform[] = [
      { x: 0, y: 550, w: 400, h: 40, type: "stone" },
      { x: 450, y: 480, w: 200, h: 30, type: "moss" },
      { x: 700, y: 420, w: 180, h: 30, type: "stone" },
      { x: 930, y: 370, w: 150, h: 30, type: "crumbling", crumble: 0 },
      { x: 1130, y: 320, w: 200, h: 30, type: "moss" },
      { x: 1380, y: 400, w: 160, h: 30, type: "stone" },
      { x: 1590, y: 330, w: 120, h: 30, type: "moving", moveDir: 1, moveRange: 120, moveOrigin: 1590 },
      { x: 1760, y: 280, w: 200, h: 30, type: "stone" },
      { x: 2010, y: 350, w: 160, h: 30, type: "moss" },
      { x: 2220, y: 300, w: 300, h: 40, type: "stone" },
      { x: 2580, y: 250, w: 200, h: 30, type: "stone" },
      { x: 0, y: 700, w: 2800, h: 40, type: "stone" },
    ];
    const collectibles: Collectible[] = [
      { x: 100, y: 510, radius: 14, collected: false, storyIndex: 0, glowPhase: 0 },
      { x: 800, y: 380, radius: 14, collected: false, storyIndex: 1, glowPhase: 1 },
      { x: 1200, y: 280, radius: 14, collected: false, storyIndex: 2, glowPhase: 2 },
      { x: 1820, y: 240, radius: 14, collected: false, storyIndex: 3, glowPhase: 0.5 },
    ];
    const enemies: Enemy[] = [
      { x: 480, y: 440, w: 30, h: 40, dir: 1, speed: 1.2, patrolLeft: 460, patrolRight: 620, vy: 0, onGround: true, opacity: 0.8 },
      { x: 1400, y: 360, w: 30, h: 40, dir: -1, speed: 1.5, patrolLeft: 1390, patrolRight: 1520, vy: 0, onGround: true, opacity: 0.8 },
      { x: 2020, y: 310, w: 30, h: 40, dir: 1, speed: 1.0, patrolLeft: 2010, patrolRight: 2160, vy: 0, onGround: true, opacity: 0.8 },
    ];
    const portal: Portal = { x: 2620, y: 190, w: 50, h: 60, active: false, phase: 0 };
    const ambientParticles = Array.from({ length: 40 }, () => ({
      x: Math.random() * 2800, y: Math.random() * 700,
      vy: -(0.1 + Math.random() * 0.3),
      alpha: Math.random() * 0.4,
      size: 1 + Math.random() * 2,
    }));
    return {
      width: 2800, height: 740,
      spawnX: 60, spawnY: 480,
      platforms, collectibles, enemies, portal,
      bgColor: ["#0a0a1a", "#111128"],
      ambientParticles,
      introDialogue: LEVEL_INTROS[0],
      exitDialogue: LEVEL_EXITS[0],
    };
  }
  if (idx === 1) {
    const platforms: Platform[] = [
      { x: 0, y: 580, w: 360, h: 40, type: "stone" },
      { x: 410, y: 510, w: 150, h: 30, type: "moss" },
      { x: 610, y: 440, w: 130, h: 30, type: "crumbling", crumble: 0 },
      { x: 790, y: 370, w: 170, h: 30, type: "stone" },
      { x: 1010, y: 310, w: 100, h: 30, type: "moving", moveDir: 1, moveRange: 100, moveOrigin: 1010 },
      { x: 1160, y: 260, w: 140, h: 30, type: "moss" },
      { x: 1350, y: 350, w: 120, h: 30, type: "crumbling", crumble: 0 },
      { x: 1520, y: 290, w: 160, h: 30, type: "stone" },
      { x: 1730, y: 220, w: 140, h: 30, type: "moving", moveDir: -1, moveRange: 90, moveOrigin: 1730 },
      { x: 1920, y: 280, w: 180, h: 30, type: "stone" },
      { x: 2150, y: 340, w: 130, h: 30, type: "moss" },
      { x: 2330, y: 260, w: 200, h: 30, type: "stone" },
      { x: 2580, y: 200, w: 200, h: 30, type: "stone" },
      { x: 0, y: 720, w: 2800, h: 40, type: "stone" },
    ];
    const collectibles: Collectible[] = [
      { x: 80, y: 540, radius: 14, collected: false, storyIndex: 4, glowPhase: 0 },
      { x: 840, y: 330, radius: 14, collected: false, storyIndex: 5, glowPhase: 0.7 },
      { x: 1220, y: 220, radius: 14, collected: false, storyIndex: 6, glowPhase: 1.4 },
      { x: 1970, y: 240, radius: 14, collected: false, storyIndex: 7, glowPhase: 2.1 },
    ];
    const enemies: Enemy[] = [
      { x: 430, y: 470, w: 32, h: 44, dir: 1, speed: 1.6, patrolLeft: 415, patrolRight: 545, vy: 0, onGround: true, opacity: 0.85 },
      { x: 810, y: 330, w: 32, h: 44, dir: -1, speed: 1.8, patrolLeft: 800, patrolRight: 950, vy: 0, onGround: true, opacity: 0.85 },
      { x: 1530, y: 250, w: 32, h: 44, dir: 1, speed: 2.0, patrolLeft: 1525, patrolRight: 1660, vy: 0, onGround: true, opacity: 0.85 },
      { x: 2160, y: 300, w: 32, h: 44, dir: -1, speed: 1.5, patrolLeft: 2150, patrolRight: 2310, vy: 0, onGround: true, opacity: 0.85 },
    ];
    const portal: Portal = { x: 2620, y: 130, w: 50, h: 65, active: false, phase: 0 };
    const ambientParticles = Array.from({ length: 50 }, () => ({
      x: Math.random() * 2800, y: Math.random() * 740,
      vy: -(0.15 + Math.random() * 0.4),
      alpha: Math.random() * 0.5,
      size: 1 + Math.random() * 2.5,
    }));
    return {
      width: 2800, height: 760,
      spawnX: 60, spawnY: 510,
      platforms, collectibles, enemies, portal,
      bgColor: ["#060612", "#0d0d22"],
      ambientParticles,
      introDialogue: LEVEL_INTROS[1],
      exitDialogue: LEVEL_EXITS[1],
    };
  }
  // Level 3
  const platforms: Platform[] = [
    { x: 0, y: 600, w: 300, h: 40, type: "stone" },
    { x: 350, y: 530, w: 120, h: 30, type: "moss" },
    { x: 520, y: 460, w: 100, h: 30, type: "crumbling", crumble: 0 },
    { x: 660, y: 390, w: 130, h: 30, type: "moving", moveDir: 1, moveRange: 80, moveOrigin: 660 },
    { x: 840, y: 330, w: 120, h: 30, type: "stone" },
    { x: 1010, y: 270, w: 100, h: 30, type: "crumbling", crumble: 0 },
    { x: 1160, y: 210, w: 140, h: 30, type: "moss" },
    { x: 1350, y: 280, w: 110, h: 30, type: "moving", moveDir: -1, moveRange: 70, moveOrigin: 1350 },
    { x: 1510, y: 210, w: 140, h: 30, type: "stone" },
    { x: 1700, y: 160, w: 120, h: 30, type: "crumbling", crumble: 0 },
    { x: 1870, y: 220, w: 160, h: 30, type: "stone" },
    { x: 2080, y: 270, w: 120, h: 30, type: "moss" },
    { x: 2250, y: 200, w: 150, h: 30, type: "stone" },
    { x: 2450, y: 140, w: 200, h: 30, type: "stone" },
    { x: 0, y: 740, w: 2700, h: 40, type: "stone" },
  ];
  const collectibles: Collectible[] = [
    { x: 100, y: 560, radius: 14, collected: false, storyIndex: 8, glowPhase: 0 },
    { x: 870, y: 290, radius: 16, collected: false, storyIndex: 8, glowPhase: 0 },
  ];
  const enemies: Enemy[] = [
    { x: 360, y: 490, w: 35, h: 48, dir: 1, speed: 2.0, patrolLeft: 355, patrolRight: 455, vy: 0, onGround: true, opacity: 0.9 },
    { x: 660, y: 350, w: 35, h: 48, dir: 1, speed: 2.2, patrolLeft: 655, patrolRight: 770, vy: 0, onGround: true, opacity: 0.9 },
    { x: 1010, y: 230, w: 35, h: 48, dir: -1, speed: 2.5, patrolLeft: 1005, patrolRight: 1095, vy: 0, onGround: true, opacity: 0.9 },
    { x: 1520, y: 170, w: 35, h: 48, dir: 1, speed: 2.3, patrolLeft: 1515, patrolRight: 1625, vy: 0, onGround: true, opacity: 0.9 },
    { x: 2260, y: 160, w: 35, h: 48, dir: -1, speed: 2.0, patrolLeft: 2255, patrolRight: 2380, vy: 0, onGround: true, opacity: 0.9 },
  ];
  const portal: Portal = { x: 2480, y: 70, w: 55, h: 70, active: false, phase: 0 };
  const ambientParticles = Array.from({ length: 60 }, () => ({
    x: Math.random() * 2700, y: Math.random() * 760,
    vy: -(0.2 + Math.random() * 0.5),
    alpha: Math.random() * 0.6,
    size: 1 + Math.random() * 3,
  }));
  return {
    width: 2700, height: 780,
    spawnX: 60, spawnY: 540,
    platforms, collectibles, enemies, portal,
    bgColor: ["#030308", "#080814"],
    ambientParticles,
    introDialogue: LEVEL_INTROS[2],
    exitDialogue: LEVEL_EXITS[2],
  };
}

// ---- Main Component ----
export default function BeneathGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>("menu");
  const [gameState, setGameState] = useState<GameState>("menu");
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>([]);
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const [dialogueCallback, setDialogueCallback] = useState<(() => void) | null>(null);
  const [collectedPages, setCollectedPages] = useState<string[]>([]);
  const [showPage, setShowPage] = useState<string | null>(null);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [lives, setLives] = useState(3);
  const [levelCollected, setLevelCollected] = useState(0);
  const [levelTotal, setLevelTotal] = useState(0);
  const [muteSound, setMuteSound] = useState(true);

  const gameRef = useRef<{
    player: { x: number; y: number; vx: number; vy: number; w: number; h: number; onGround: boolean; facing: number; lanternPhase: number; hitFlash: number };
    camera: Vec2;
    level: Level;
    levelIdx: number;
    lives: number;
    keys: Record<string, boolean>;
    animFrame: number;
    time: number;
    collectingPage: string | null;
    respawnTimer: number;
    dialoguePending: DialogueLine[] | null;
    dialoguePendingCb: (() => void) | null;
    exitDialogueDone: boolean;
    invincible: number;
  } | null>(null);

  const bgMusicRef = useRef<HTMLAudioElement | null>(null);

  const openDialogue = useCallback((lines: DialogueLine[], cb: () => void) => {
    stateRef.current = "dialogue";
    setGameState("dialogue");
    setDialogueLines(lines);
    setDialogueIdx(0);
    setDialogueCallback(() => cb);
  }, []);

  const advanceDialogue = useCallback(() => {
    setDialogueIdx(prev => {
      const next = prev + 1;
      if (next >= dialogueLines.length) {
        stateRef.current = "playing";
        setGameState("playing");
        if (dialogueCallback) dialogueCallback();
        return 0;
      }
      return next;
    });
  }, [dialogueLines.length, dialogueCallback]);

  const startLevel = useCallback((idx: number, livesCount: number) => {
    const level = buildLevel(idx);
    const p = {
      x: level.spawnX, y: level.spawnY,
      vx: 0, vy: 0,
      w: 28, h: 42,
      onGround: false, facing: 1,
      lanternPhase: 0, hitFlash: 0,
    };
    gameRef.current = {
      player: p,
      camera: { x: 0, y: 0 },
      level,
      levelIdx: idx,
      lives: livesCount,
      keys: {},
      animFrame: 0,
      time: 0,
      collectingPage: null,
      respawnTimer: 0,
      dialoguePending: null,
      dialoguePendingCb: null,
      exitDialogueDone: false,
      invincible: 0,
    };
    setCurrentLevel(idx);
    setLives(livesCount);
    setLevelCollected(0);
    setLevelTotal(level.collectibles.length);

    stateRef.current = "dialogue";
    setGameState("dialogue");
    setDialogueLines(level.introDialogue);
    setDialogueIdx(0);
    setDialogueCallback(() => () => {
      stateRef.current = "playing";
      setGameState("playing");
    });
  }, []);

  const startGame = useCallback(() => {
    stateRef.current = "playing";
    setCollectedPages([]);
    setShowPage(null);
    startLevel(0, 3);
  }, [startLevel]);

  // ---- Game Loop ----
  useEffect(() => {
    if (gameState !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const g = gameRef.current;
    if (!g) return;

    const GRAVITY = 0.55;
    const JUMP_FORCE = -13;
    const MOVE_SPEED = 4.2;
    const LANTERN_RADIUS = 160;
    const W = canvas.width;
    const H = canvas.height;

    function rectCollide(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    function update() {
      if (stateRef.current !== "playing") return;
      g.time++;
      g.player.lanternPhase += 0.04;
      if (g.invincible > 0) g.invincible--;
      if (g.player.hitFlash > 0) g.player.hitFlash--;

      // Handle pending dialogue after page collect
      if (g.dialoguePending && !g.collectingPage) {
        const lines = g.dialoguePending;
        const cb = g.dialoguePendingCb ?? (() => {});
        g.dialoguePending = null;
        g.dialoguePendingCb = null;
        openDialogue(lines, cb);
        return;
      }

      // Input
      const k = g.keys;
      let moving = false;
      if (k["ArrowLeft"] || k["KeyA"]) {
        g.player.vx = -MOVE_SPEED;
        g.player.facing = -1;
        moving = true;
      } else if (k["ArrowRight"] || k["KeyD"]) {
        g.player.vx = MOVE_SPEED;
        g.player.facing = 1;
        moving = true;
      } else {
        g.player.vx *= 0.8;
      }
      if ((k["ArrowUp"] || k["KeyW"] || k["Space"]) && g.player.onGround) {
        g.player.vy = JUMP_FORCE;
        g.player.onGround = false;
      }

      // Gravity
      g.player.vy += GRAVITY;
      g.player.vy = Math.min(g.player.vy, 18);

      // Move X
      g.player.x += g.player.vx;
      g.player.x = Math.max(0, Math.min(g.player.x, g.level.width - g.player.w));

      // Platform collisions X
      for (const plat of g.level.platforms) {
        const px = plat.type === "moving" ? plat.x : plat.x;
        if (rectCollide(g.player.x, g.player.y, g.player.w, g.player.h, px, plat.y, plat.w, plat.h)) {
          if (g.player.vx > 0) g.player.x = px - g.player.w;
          else if (g.player.vx < 0) g.player.x = px + plat.w;
          g.player.vx = 0;
        }
      }

      // Move Y
      g.player.y += g.player.vy;
      g.player.onGround = false;

      // Platform collisions Y + moving platforms
      for (const plat of g.level.platforms) {
        // Move platform
        if (plat.type === "moving" && plat.moveDir !== undefined && plat.moveRange !== undefined && plat.moveOrigin !== undefined) {
          plat.x += plat.moveDir * 0.8;
          if (plat.x > plat.moveOrigin + plat.moveRange || plat.x < plat.moveOrigin - plat.moveRange) {
            plat.moveDir *= -1;
          }
        }

        const px = plat.x;
        if (rectCollide(g.player.x, g.player.y, g.player.w, g.player.h, px, plat.y, plat.w, plat.h)) {
          if (g.player.vy > 0) {
            g.player.y = plat.y - g.player.h;
            g.player.vy = 0;
            g.player.onGround = true;

            if (plat.type === "crumbling" && plat.crumble !== undefined) {
              plat.crumble = Math.min(1, plat.crumble + 0.012);
              if (plat.crumble >= 1) {
                plat.w = 0; // collapsed
              }
            }

            // Ride moving platform
            if (plat.type === "moving" && plat.moveDir !== undefined) {
              g.player.x += plat.moveDir * 0.8;
            }
          } else if (g.player.vy < 0) {
            g.player.y = plat.y + plat.h;
            g.player.vy = 0;
          }
        }
      }

      // Fall death
      if (g.player.y > g.level.height + 100) {
        g.lives--;
        setLives(g.lives);
        if (g.lives <= 0) {
          stateRef.current = "gameOver";
          setGameState("gameOver");
        } else {
          g.player.x = g.level.spawnX;
          g.player.y = g.level.spawnY;
          g.player.vx = 0;
          g.player.vy = 0;
          g.invincible = 90;
        }
        return;
      }

      // Collectibles
      for (const col of g.level.collectibles) {
        if (col.collected) continue;
        col.glowPhase += 0.05;
        const dx = g.player.x + g.player.w / 2 - col.x;
        const dy = g.player.y + g.player.h / 2 - col.y;
        if (Math.sqrt(dx * dx + dy * dy) < col.radius + 15) {
          col.collected = true;
          const pageText = STORY_PAGES[col.storyIndex] ?? STORY_PAGES[STORY_PAGES.length - 1];
          setCollectedPages(prev => [...prev, pageText]);
          setLevelCollected(prev => prev + 1);
          setShowPage(pageText);
          setTimeout(() => setShowPage(null), 3500);
        }
      }

      // Portal
      const allCollected = g.level.collectibles.every(c => c.collected);
      g.level.portal.active = allCollected;
      g.level.portal.phase += 0.05;

      if (allCollected && !g.exitDialogueDone &&
        rectCollide(g.player.x, g.player.y, g.player.w, g.player.h,
          g.level.portal.x, g.level.portal.y, g.level.portal.w, g.level.portal.h)) {
        g.exitDialogueDone = true;
        const isLast = g.levelIdx >= 2;
        openDialogue(g.level.exitDialogue, () => {
          if (isLast) {
            stateRef.current = "victory";
            setGameState("victory");
          } else {
            startLevel(g.levelIdx + 1, g.lives);
          }
        });
        return;
      }

      // Enemies
      for (const enemy of g.level.enemies) {
        enemy.x += enemy.dir * enemy.speed;
        if (enemy.x < enemy.patrolLeft || enemy.x + enemy.w > enemy.patrolRight) {
          enemy.dir *= -1;
        }

        // Player-enemy collision
        if (g.invincible <= 0 &&
          rectCollide(g.player.x, g.player.y, g.player.w, g.player.h,
            enemy.x, enemy.y, enemy.w, enemy.h)) {
          g.lives--;
          g.player.hitFlash = 40;
          g.invincible = 100;
          setLives(g.lives);
          if (g.lives <= 0) {
            stateRef.current = "gameOver";
            setGameState("gameOver");
            return;
          }
        }
      }

      // Ambient particles
      for (const p of g.level.ambientParticles) {
        p.y += p.vy;
        if (p.y < -10) {
          p.y = g.level.height;
          p.x = Math.random() * g.level.width;
        }
      }

      // Camera
      const targetCamX = g.player.x - W / 2 + g.player.w / 2;
      const targetCamY = g.player.y - H / 2 + g.player.h / 2;
      g.camera.x += (targetCamX - g.camera.x) * 0.08;
      g.camera.y += (targetCamY - g.camera.y) * 0.08;
      g.camera.x = Math.max(0, Math.min(g.camera.x, g.level.width - W));
      g.camera.y = Math.max(0, Math.min(g.camera.y, g.level.height - H));
    }

    function drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform, cx: number, cy: number) {
      if (plat.w <= 0) return;
      const x = plat.x - cx;
      const y = plat.y - cy;
      const crumbleFactor = plat.crumble ?? 0;

      if (plat.type === "stone" || plat.type === "moving") {
        ctx.fillStyle = plat.type === "moving" ? "#3a2860" : "#2a2a3a";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = "#3a3a4e";
        ctx.fillRect(x, y, plat.w, 6);
        // Subtle stone texture lines
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        for (let i = 0; i < plat.w; i += 30) {
          ctx.beginPath();
          ctx.moveTo(x + i, y);
          ctx.lineTo(x + i, y + plat.h);
          ctx.stroke();
        }
        if (plat.type === "moving") {
          ctx.fillStyle = "rgba(160,100,255,0.3)";
          ctx.fillRect(x, y, plat.w, 4);
        }
      } else if (plat.type === "moss") {
        ctx.fillStyle = "#1e2e1e";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = "#2a4a2a";
        ctx.fillRect(x, y, plat.w, 6);
        ctx.fillStyle = "rgba(40,160,40,0.2)";
        for (let i = 0; i < plat.w; i += 8) {
          const h2 = 3 + Math.sin(i * 0.7) * 2;
          ctx.fillRect(x + i, y - h2 + 4, 5, h2);
        }
      } else if (plat.type === "crumbling") {
        const alpha = 1 - crumbleFactor * 0.7;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#3a2a1a";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = "#5a4a2a";
        ctx.fillRect(x, y, plat.w, 5);
        if (crumbleFactor > 0) {
          ctx.fillStyle = `rgba(200,150,80,${crumbleFactor * 0.5})`;
          ctx.fillRect(x, y, plat.w, plat.h);
        }
        ctx.globalAlpha = 1;
      }
    }

    function draw() {
      const g2 = gameRef.current;
      if (!g2) return;
      const { player, camera, level } = g2;
      const cx = camera.x, cy = camera.y;

      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, level.bgColor[0]);
      grad.addColorStop(1, level.bgColor[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Ambient particles (spores/dust)
      for (const p of level.ambientParticles) {
        const sx = p.x - cx;
        const sy = p.y - cy;
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
        ctx.globalAlpha = p.alpha * 0.6;
        ctx.fillStyle = "#8888ff";
        ctx.beginPath();
        ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Background stalactites
      ctx.fillStyle = "rgba(20,20,40,0.8)";
      for (let i = 0; i < level.width; i += 80) {
        const h = 30 + Math.sin(i * 0.07) * 20;
        const sx = i - cx;
        if (sx > -80 && sx < W + 80) {
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 30, 0);
          ctx.lineTo(sx + 15, h);
          ctx.fill();
        }
      }

      // Platforms
      for (const plat of level.platforms) {
        drawPlatform(ctx, plat, cx, cy);
      }

      // Collectibles
      for (const col of level.collectibles) {
        if (col.collected) continue;
        const sx = col.x - cx;
        const sy = col.y - cy;
        if (sx < -40 || sx > W + 40) continue;
        const glow = 0.6 + Math.sin(col.glowPhase) * 0.4;

        // Outer glow
        const radGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, col.radius * 2.5);
        radGrad.addColorStop(0, `rgba(180,120,255,${glow * 0.5})`);
        radGrad.addColorStop(1, "rgba(180,120,255,0)");
        ctx.fillStyle = radGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, col.radius * 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Core orb
        ctx.fillStyle = `rgba(200,160,255,${glow})`;
        ctx.beginPath();
        ctx.arc(sx, sy, col.radius, 0, Math.PI * 2);
        ctx.fill();

        // Page icon
        ctx.fillStyle = "white";
        ctx.font = "bold 12px serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("📄", sx, sy);
      }

      // Portal
      const port = level.portal;
      const psx = port.x - cx;
      const psy = port.y - cy;
      if (port.active) {
        const portalGlow = 0.7 + Math.sin(port.phase) * 0.3;
        const pGrad = ctx.createRadialGradient(psx + port.w / 2, psy + port.h / 2, 5, psx + port.w / 2, psy + port.h / 2, port.w * 1.5);
        pGrad.addColorStop(0, `rgba(100,200,255,${portalGlow * 0.8})`);
        pGrad.addColorStop(1, "rgba(100,200,255,0)");
        ctx.fillStyle = pGrad;
        ctx.fillRect(psx - port.w, psy - port.h, port.w * 4, port.h * 4);

        ctx.strokeStyle = `rgba(150,220,255,${portalGlow})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(psx, psy, port.w, port.h);
        ctx.fillStyle = `rgba(80,180,255,${portalGlow * 0.5})`;
        ctx.fillRect(psx, psy, port.w, port.h);

        ctx.fillStyle = "rgba(200,240,255,0.9)";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DESCEND", psx + port.w / 2, psy - 10);
      } else {
        ctx.fillStyle = "rgba(60,60,80,0.6)";
        ctx.fillRect(psx, psy, port.w, port.h);
        ctx.strokeStyle = "rgba(100,100,120,0.4)";
        ctx.lineWidth = 2;
        ctx.strokeRect(psx, psy, port.w, port.h);
      }

      // Enemies
      for (const enemy of level.enemies) {
        const esx = enemy.x - cx;
        const esy = enemy.y - cy;
        if (esx < -80 || esx > W + 80) continue;

        const swayX = Math.sin(g.time * 0.05 + enemy.x * 0.01) * 2;
        const wobbleY = Math.sin(g.time * 0.08) * 1.5;

        // Shadow creature - wispy dark form
        const eyeGlow = 0.5 + Math.sin(g.time * 0.06) * 0.5;
        ctx.globalAlpha = enemy.opacity * 0.85;
        const shGrad = ctx.createRadialGradient(esx + enemy.w / 2 + swayX, esy + enemy.h / 2 + wobbleY, 0,
          esx + enemy.w / 2 + swayX, esy + enemy.h / 2 + wobbleY, enemy.w * 0.8);
        shGrad.addColorStop(0, "rgba(20,0,40,0.95)");
        shGrad.addColorStop(0.6, "rgba(10,0,20,0.7)");
        shGrad.addColorStop(1, "rgba(5,0,10,0)");
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(esx + enemy.w / 2 + swayX, esy + enemy.h / 2 + wobbleY, enemy.w * 0.8, enemy.h * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Eyes
        const eyeOffX = enemy.dir > 0 ? 4 : -4;
        ctx.fillStyle = `rgba(255,50,50,${eyeGlow})`;
        ctx.beginPath();
        ctx.arc(esx + enemy.w / 2 + eyeOffX - 5 + swayX, esy + enemy.h * 0.3 + wobbleY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(esx + enemy.w / 2 + eyeOffX + 5 + swayX, esy + enemy.h * 0.3 + wobbleY, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      const px = player.x - cx;
      const py = player.y - cy;
      const flashAlpha = player.hitFlash > 0 ? (player.hitFlash % 8 < 4 ? 0.3 : 1) : 1;

      // Body
      ctx.globalAlpha = flashAlpha * (g.invincible > 0 ? 0.7 : 1);
      ctx.fillStyle = "#4a3060";
      ctx.fillRect(px, py + 14, player.w, player.h - 14);

      // Coat/cloak
      ctx.fillStyle = "#3a2050";
      ctx.beginPath();
      ctx.moveTo(px + player.w / 2 * (1 - player.facing * 0.3), py + 20);
      ctx.lineTo(px + (player.facing > 0 ? -4 : player.w + 4), py + player.h + 6);
      ctx.lineTo(px + player.w + (player.facing > 0 ? 4 : -4), py + player.h + 6);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = "#c8a87a";
      ctx.beginPath();
      ctx.arc(px + player.w / 2, py + 10, 10, 0, Math.PI * 2);
      ctx.fill();

      // Hat
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(px + player.w / 2 - 12, py + 1, 24, 6);
      ctx.fillRect(px + player.w / 2 - 7, py - 10, 14, 13);
      ctx.globalAlpha = 1;

      // Lantern
      const lanternX = px + player.w / 2 + player.facing * 14;
      const lanternY = py + 20;
      const lanternPulse = 1 + Math.sin(player.lanternPhase) * 0.15;

      // Lantern light effect
      const lanternGrad = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, LANTERN_RADIUS * lanternPulse);
      lanternGrad.addColorStop(0, "rgba(255,200,80,0.25)");
      lanternGrad.addColorStop(0.4, "rgba(255,160,40,0.12)");
      lanternGrad.addColorStop(1, "rgba(255,140,20,0)");
      ctx.fillStyle = lanternGrad;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, LANTERN_RADIUS * lanternPulse, 0, Math.PI * 2);
      ctx.fill();

      // Lantern body
      ctx.fillStyle = "#c8a020";
      ctx.fillRect(lanternX - 4, lanternY - 6, 8, 12);
      ctx.fillStyle = "rgba(255,220,100,0.8)";
      ctx.fillRect(lanternX - 3, lanternY - 5, 6, 10);

      // Darkness vignette overlay
      const vigX = px + player.w / 2;
      const vigY = py + player.h / 2;
      const vigGrad = ctx.createRadialGradient(vigX, vigY, LANTERN_RADIUS * 0.3 * lanternPulse, vigX, vigY, Math.max(W, H) * 1.2);
      vigGrad.addColorStop(0, "rgba(0,0,0,0)");
      vigGrad.addColorStop(0.6, "rgba(0,0,0,0.6)");
      vigGrad.addColorStop(1, "rgba(0,0,0,0.97)");
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, W, H);
    }

    let rafId: number;
    function loop() {
      if (!canvasRef.current) return;
      update();
      draw();
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, openDialogue, startLevel]);

  // Key listeners
  useEffect(() => {
    if (!gameRef.current) return;
    const onDown = (e: KeyboardEvent) => {
      if (gameRef.current) gameRef.current.keys[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => {
      if (gameRef.current) gameRef.current.keys[e.code] = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [gameState]);

  // Background music
  useEffect(() => {
    const audio = new Audio("/sounds/background.mp3");
    audio.loop = true;
    audio.volume = 0.25;
    bgMusicRef.current = audio;
    return () => {
      audio.pause();
      audio.src = "";
    };
  }, []);

  const toggleMute = () => {
    setMuteSound(prev => {
      const next = !prev;
      if (bgMusicRef.current) {
        if (next) {
          bgMusicRef.current.pause();
        } else {
          bgMusicRef.current.play().catch(() => {});
        }
      }
      return next;
    });
  };

  // ---- Screens ----
  if (gameState === "menu") {
    return (
      <div style={{
        width: "100vw", height: "100vh", background: "radial-gradient(ellipse at center, #0a0820 0%, #020208 100%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        fontFamily: "serif", color: "#c8b8e8", position: "relative", overflow: "hidden",
      }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} style={{
              position: "absolute",
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              width: 2, height: 2,
              borderRadius: "50%",
              background: `rgba(160,120,255,${0.2 + Math.random() * 0.4})`,
              animation: `pulse ${2 + Math.random() * 3}s infinite alternate`,
            }} />
          ))}
        </div>

        <div style={{ textAlign: "center", zIndex: 1, maxWidth: 600, padding: "0 30px" }}>
          <div style={{ fontSize: 11, letterSpacing: 8, color: "#8868b8", marginBottom: 12, textTransform: "uppercase" }}>A mystery in three descents</div>
          <h1 style={{
            fontSize: 58, fontWeight: "bold", margin: "0 0 8px",
            background: "linear-gradient(180deg, #e8d8ff, #8848c8)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            textShadow: "none", letterSpacing: 3,
          }}>BENEATH<br />THE SURFACE</h1>
          <div style={{ width: 200, height: 1, background: "linear-gradient(90deg,transparent,#6848a8,transparent)", margin: "20px auto" }} />
          <p style={{ fontSize: 14, lineHeight: 1.8, color: "#a898c8", marginBottom: 40, fontStyle: "italic" }}>
            "The earth keeps its oldest secrets in the deepest dark.<br />
            Archaeologist Mira descends to uncover the truth —<br />
            and something waits for her there."
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
            <button onClick={startGame} style={{
              background: "linear-gradient(135deg, #3a1860, #180830)",
              border: "1px solid #6848a8", color: "#e8d8ff",
              padding: "14px 60px", fontSize: 16, letterSpacing: 4,
              cursor: "pointer", fontFamily: "serif", textTransform: "uppercase",
              transition: "all 0.2s",
            }}
              onMouseEnter={e => (e.currentTarget.style.background = "linear-gradient(135deg,#5a2880,#280848)")}
              onMouseLeave={e => (e.currentTarget.style.background = "linear-gradient(135deg,#3a1860,#180830)")}
            >
              Begin Descent
            </button>
          </div>

          <div style={{ marginTop: 50, fontSize: 12, color: "#604880", lineHeight: 1.8 }}>
            <div style={{ marginBottom: 6 }}>WASD / Arrow Keys — Move & Jump</div>
            <div>Collect glowing pages • Reach the portal to descend deeper</div>
            <div style={{ marginTop: 6 }}>Avoid the shadow creatures • 3 lives</div>
          </div>
        </div>

        <style>{`@keyframes pulse { from { opacity:0.2; } to { opacity:0.8; } }`}</style>
      </div>
    );
  }

  if (gameState === "gameOver") {
    return (
      <div style={{
        width: "100vw", height: "100vh", background: "#030308",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        fontFamily: "serif", color: "#c8b8e8",
      }}>
        <div style={{ fontSize: 11, letterSpacing: 8, color: "#682828", textTransform: "uppercase", marginBottom: 16 }}>The dark claims you</div>
        <h2 style={{ fontSize: 44, color: "#c82828", margin: "0 0 20px", letterSpacing: 2 }}>LOST IN THE DEEP</h2>
        <div style={{ width: 200, height: 1, background: "linear-gradient(90deg,transparent,#682828,transparent)", margin: "0 auto 30px" }} />
        <p style={{ color: "#886868", fontSize: 14, marginBottom: 40, fontStyle: "italic" }}>The shadows whisper your name in the dark...</p>
        <div style={{ display: "flex", gap: 20 }}>
          <button onClick={startGame} style={{
            background: "#1a0808", border: "1px solid #682828", color: "#e8b8b8",
            padding: "12px 40px", fontSize: 14, cursor: "pointer", fontFamily: "serif", letterSpacing: 3,
          }}>Try Again</button>
          <button onClick={() => { setGameState("menu"); stateRef.current = "menu"; }} style={{
            background: "#080810", border: "1px solid #483868", color: "#c8b8e8",
            padding: "12px 40px", fontSize: 14, cursor: "pointer", fontFamily: "serif", letterSpacing: 3,
          }}>Main Menu</button>
        </div>
      </div>
    );
  }

  if (gameState === "victory") {
    return (
      <div style={{
        width: "100vw", height: "100vh", background: "radial-gradient(ellipse at center, #08060e 0%, #020208 100%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        fontFamily: "serif", color: "#c8d8ff", overflowY: "auto",
      }}>
        <div style={{ textAlign: "center", maxWidth: 650, padding: "40px 30px" }}>
          <div style={{ fontSize: 11, letterSpacing: 8, color: "#6888c8", textTransform: "uppercase", marginBottom: 12 }}>The truth revealed</div>
          <h2 style={{ fontSize: 44, margin: "0 0 8px", background: "linear-gradient(180deg,#e8f0ff,#4868c8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SURFACE BROKEN</h2>
          <div style={{ width: 200, height: 1, background: "linear-gradient(90deg,transparent,#4868c8,transparent)", margin: "20px auto 30px" }} />
          <p style={{ color: "#8898b8", lineHeight: 1.9, fontSize: 14, marginBottom: 40, fontStyle: "italic" }}>
            "Mira stood at the bottom of everything.<br />Not a place. A perception.<br />
            The ancient thing looked back through her eyes<br />and found what it was looking for — a witness."
          </p>

          <div style={{ background: "rgba(20,20,40,0.8)", border: "1px solid #303060", padding: 24, marginBottom: 30, textAlign: "left" }}>
            <div style={{ fontSize: 12, letterSpacing: 4, color: "#6888b8", marginBottom: 16, textTransform: "uppercase" }}>Research Journals Recovered — {collectedPages.length} of {STORY_PAGES.length}</div>
            <div style={{ maxHeight: 200, overflowY: "auto", paddingRight: 8 }}>
              {collectedPages.map((p, i) => (
                <p key={i} style={{ fontSize: 12, color: "#a0b0d0", marginBottom: 10, lineHeight: 1.7, borderBottom: "1px solid rgba(100,100,150,0.2)", paddingBottom: 10 }}>
                  <span style={{ color: "#6888b8" }}>[{i + 1}]</span> {p}
                </p>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
            <button onClick={startGame} style={{
              background: "linear-gradient(135deg,#101830,#080818)", border: "1px solid #4868a8",
              color: "#c8d8ff", padding: "12px 40px", fontSize: 14, cursor: "pointer", fontFamily: "serif", letterSpacing: 3,
            }}>Descend Again</button>
            <button onClick={() => { setGameState("menu"); stateRef.current = "menu"; }} style={{
              background: "#080810", border: "1px solid #303058", color: "#8898b8",
              padding: "12px 40px", fontSize: 14, cursor: "pointer", fontFamily: "serif", letterSpacing: 3,
            }}>Surface</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative", overflow: "hidden", background: "#020208" }}>
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        style={{ display: "block", width: "100%", height: "100%" }}
      />

      {/* HUD */}
      {(gameState === "playing" || gameState === "dialogue") && (
        <div style={{
          position: "absolute", top: 16, left: 0, right: 0,
          display: "flex", justifyContent: "space-between", alignItems: "flex-start",
          padding: "0 20px", pointerEvents: "none", zIndex: 10,
        }}>
          <div style={{
            background: "rgba(8,4,18,0.85)", border: "1px solid #302848",
            padding: "8px 18px", fontFamily: "serif", color: "#c8b8e8",
          }}>
            <div style={{ fontSize: 10, letterSpacing: 4, color: "#6848a8", marginBottom: 6 }}>DEPTH — LEVEL {currentLevel + 1} / 3</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {Array.from({ length: 3 }).map((_, i) => (
                <span key={i} style={{ fontSize: 18 }}>{i < lives ? "🕯️" : "💀"}</span>
              ))}
            </div>
          </div>

          <div style={{
            background: "rgba(8,4,18,0.85)", border: "1px solid #302848",
            padding: "8px 18px", fontFamily: "serif", color: "#c8b8e8", textAlign: "right",
          }}>
            <div style={{ fontSize: 10, letterSpacing: 4, color: "#6848a8", marginBottom: 4 }}>PAGES RECOVERED</div>
            <div style={{ fontSize: 14 }}>
              {Array.from({ length: levelTotal }).map((_, i) => (
                <span key={i} style={{ marginLeft: 4, opacity: i < levelCollected ? 1 : 0.3 }}>📄</span>
              ))}
            </div>
            {levelCollected < levelTotal && (
              <div style={{ fontSize: 10, color: "#806898", marginTop: 4 }}>Collect all to open portal</div>
            )}
          </div>
        </div>
      )}

      {/* Story page popup */}
      {showPage && (
        <div style={{
          position: "absolute", bottom: 100, left: "50%", transform: "translateX(-50%)",
          background: "rgba(8,4,18,0.95)", border: "1px solid #504878",
          padding: "20px 28px", maxWidth: 480, fontFamily: "serif",
          color: "#c8b8e8", zIndex: 20, animation: "fadeIn 0.3s ease",
        }}>
          <div style={{ fontSize: 10, letterSpacing: 4, color: "#8868b8", marginBottom: 10 }}>PAGE RECOVERED</div>
          <p style={{ fontSize: 13, lineHeight: 1.8, color: "#a898c8", fontStyle: "italic", margin: 0 }}>{showPage}</p>
        </div>
      )}

      {/* Dialogue overlay */}
      {gameState === "dialogue" && dialogueLines.length > 0 && (
        <div
          style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            background: "rgba(4,2,12,0.96)", borderTop: "1px solid #302848",
            padding: "24px 40px 28px", cursor: "pointer", zIndex: 30,
          }}
          onClick={advanceDialogue}
        >
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <div style={{ fontSize: 10, letterSpacing: 5, color: "#8868b8", marginBottom: 10, textTransform: "uppercase" }}>
              {dialogueLines[dialogueIdx]?.speaker}
            </div>
            <p style={{ fontSize: 16, color: "#e8d8ff", fontFamily: "serif", fontStyle: "italic", margin: 0, lineHeight: 1.7 }}>
              {dialogueLines[dialogueIdx]?.text}
            </p>
            <div style={{ marginTop: 14, fontSize: 11, color: "#504870", letterSpacing: 3 }}>
              {dialogueIdx < dialogueLines.length - 1 ? "[ CLICK TO CONTINUE ]" : "[ CLICK TO PROCEED ]"}
            </div>
          </div>
        </div>
      )}

      {/* Sound toggle */}
      <button
        onClick={toggleMute}
        style={{
          position: "absolute", top: 16, right: 16,
          background: "rgba(8,4,18,0.85)", border: "1px solid #302848",
          color: "#c8b8e8", padding: "6px 12px", cursor: "pointer",
          fontFamily: "serif", fontSize: 12, zIndex: 40,
        }}
      >
        {muteSound ? "🔇 Sound" : "🔊 Sound"}
      </button>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateX(-50%) translateY(10px); } to { opacity:1; transform:translateX(-50%) translateY(0); } }
      `}</style>
    </div>
  );
}
