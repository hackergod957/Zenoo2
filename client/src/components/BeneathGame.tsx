import { useEffect, useRef, useState, useCallback } from "react";

// ---- Types ----
type GameState = "menu" | "intro" | "playing" | "dialogue" | "levelComplete" | "gameOver" | "victory";

interface Vec2 { x: number; y: number; }
interface Rect { x: number; y: number; w: number; h: number; }

interface Platform extends Rect {
  type: "stone" | "moss" | "crumbling" | "moving" | "industrial" | "vent";
  moveDir?: number;
  moveRange?: number;
  moveOrigin?: number;
  crumble?: number;
  isLit?: boolean; // New: Lighting system
}

interface Collectible {
  x: number; y: number; radius: number;
  collected: boolean;
  storyIndex: number;
  glowPhase: number;
  type: "log" | "tool" | "secret";
}

interface Enemy {
  x: number; y: number; w: number; h: number;
  dir: number; speed: number;
  patrolLeft: number; patrolRight: number;
  vy: number; onGround: boolean;
  opacity: number;
  type: "shadow" | "drone" | "stalker";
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
  name: string;
}

// ---- Story Pages (The Surface Lore) ----
const STORY_PAGES: string[] = [
  "Entry 001: The sirens didn't stop for three days. The 'Atmospheric Collapse' they called it. We were the lucky ones. We had the bunkers.",
  "Entry 042: Resources are thinning. The Council says the Surface is still 'active'. Thermal scans show nothing but fire and static.",
  "Scrawled Note: I saw a bird today. Or I thought I did. It was just a drone, scavenging for parts. Even the machines are hungry.",
  "Maintenance Log: The ventilation in Sector 4 is failing. They're sealing the lower wards. Thousands left behind in the dark.",
  "Technical Report: The Surface isn't just hot. It's... wrong. The molecular structure of the air has changed. It's like the sky turned into glass.",
  "Personal Journal: My daughter asks what 'blue' looks like. I told her it's the color of the Surface. I hope I wasn't lying.",
  "Encrypted File: The 'Collapse' wasn't an accident. It was a reset. The elites didn't go underground—they went up. To the orbital platforms.",
  "Final Warning: They're watching us from the sky. The 'Shadows' in the tunnels are their eyes. They don't want us to return.",
  "The Truth: I've reached the final seal. The air smells... fresh? Or is that just the smell of the end? We need the Surface. Even if it kills us.",
];

// ---- Level Dialogue ----
const LEVEL_INTROS: DialogueLine[][] = [
  [
    { speaker: "ELARA", text: "The lower sectors are flooding. I have no choice but to climb." },
    { speaker: "ELARA", text: "If I can reach the central ventilation shaft, I might find a way out." },
    { speaker: "COMMMS", text: "Careful, Elara. The 'Watchers' have been seen in the maintenance tunnels." },
  ],
  [
    { speaker: "ELARA", text: "An abandoned city... right inside the mountain. This must have been the 'Safe Zone' they promised." },
    { speaker: "ELARA", text: "It's a graveyard now. The drones are still patrolling, protecting nothing." },
  ],
  [
    { speaker: "ELARA", text: "The air is vibrating. I'm close to the Surface Seal." },
    { speaker: "ELARA", text: "Whatever happened up there, staying here is a slow death. I'm going up." },
    { speaker: "VOICE", text: "You were never meant to see the sky again, child of the deep." },
  ],
];

const LEVEL_EXITS: DialogueLine[][] = [
  [
    { speaker: "ELARA", text: "I've made it past the maintenance gates. The air feels thinner here." },
    { speaker: "ELARA", text: "The city ruins are just ahead. I need to keep moving." },
  ],
  [
    { speaker: "ELARA", text: "The drones are getting more aggressive. They're trying to hide the way out." },
    { speaker: "ELARA", text: "Just one more sector. The Surface Seal is within reach." },
  ],
  [
    { speaker: "ELARA", text: "The seal is opening. The light... it's blinding." },
    { speaker: "VOICE", text: "Welcome back to the world you broke. Or what's left of it." },
    { speaker: "ELARA", text: "It doesn't matter. We're coming back. All of us." },
  ],
];

// ---- Level Builder ----
function buildLevel(idx: number): Level {
  if (idx === 0) {
    const platforms: Platform[] = [
      { x: 0, y: 550, w: 400, h: 40, type: "industrial" },
      { x: 450, y: 480, w: 200, h: 30, type: "vent" },
      { x: 700, y: 420, w: 180, h: 30, type: "industrial" },
      { x: 930, y: 370, w: 150, h: 30, type: "crumbling", crumble: 0 },
      { x: 1130, y: 320, w: 200, h: 30, type: "vent" },
      { x: 1380, y: 400, w: 160, h: 30, type: "industrial" },
      { x: 1590, y: 330, w: 120, h: 30, type: "moving", moveDir: 1, moveRange: 120, moveOrigin: 1590 },
      { x: 1760, y: 280, w: 200, h: 30, type: "industrial" },
      { x: 2010, y: 350, w: 160, h: 30, type: "vent" },
      { x: 2220, y: 300, w: 300, h: 40, type: "industrial" },
      { x: 2580, y: 250, w: 200, h: 30, type: "industrial" },
      // Removed floor to allow falling death
    ];
    const collectibles: Collectible[] = [
      { x: 100, y: 510, radius: 14, collected: false, storyIndex: 0, glowPhase: 0, type: "log" },
      { x: 800, y: 380, radius: 14, collected: false, storyIndex: 1, glowPhase: 1, type: "log" },
      { x: 1200, y: 280, radius: 14, collected: false, storyIndex: 2, glowPhase: 2, type: "log" },
      { x: 1820, y: 240, radius: 14, collected: false, storyIndex: 3, glowPhase: 0.5, type: "log" },
    ];
    const enemies: Enemy[] = [
      { x: 480, y: 440, w: 30, h: 40, dir: 1, speed: 1.5, patrolLeft: 460, patrolRight: 620, vy: 0, onGround: true, opacity: 0.8, type: "shadow" },
      { x: 1400, y: 360, w: 30, h: 40, dir: -1, speed: 1.8, patrolLeft: 1390, patrolRight: 1520, vy: 0, onGround: true, opacity: 0.8, type: "shadow" },
      { x: 2020, y: 310, w: 30, h: 40, dir: 1, speed: 1.2, patrolLeft: 2010, patrolRight: 2160, vy: 0, onGround: true, opacity: 0.8, type: "shadow" },
    ];
    const portal: Portal = { x: 2620, y: 190, w: 50, h: 60, active: false, phase: 0 };
    const ambientParticles = Array.from({ length: 40 }, () => ({
      x: Math.random() * 2800, y: Math.random() * 700,
      vy: -(0.2 + Math.random() * 0.4),
      alpha: Math.random() * 0.3,
      size: 1 + Math.random() * 2,
    }));
    return {
      name: "Sector 4: Maintenance",
      width: 2800, height: 740,
      spawnX: 60, spawnY: 480,
      platforms, collectibles, enemies, portal,
      bgColor: ["#05050a", "#10101a"],
      ambientParticles,
      introDialogue: LEVEL_INTROS[0],
      exitDialogue: LEVEL_EXITS[0],
    };
  }
  if (idx === 1) {
    const platforms: Platform[] = [
      { x: 0, y: 580, w: 360, h: 40, type: "stone" },
      { x: 410, y: 450, w: 100, h: 20, type: "industrial" },
      { x: 550, y: 350, w: 80, h: 20, type: "moving", moveDir: 1, moveRange: 150, moveOrigin: 550 },
      { x: 850, y: 420, w: 100, h: 20, type: "crumbling", crumble: 0 },
      { x: 1100, y: 300, w: 120, h: 20, type: "industrial" },
      { x: 1300, y: 220, w: 60, h: 20, type: "moving", moveDir: -1, moveRange: 100, moveOrigin: 1300 },
      { x: 1500, y: 350, w: 100, h: 20, type: "crumbling", crumble: 0 },
      { x: 1750, y: 280, w: 140, h: 20, type: "industrial" },
      { x: 2000, y: 200, w: 80, h: 20, type: "moving", moveDir: 1, moveRange: 120, moveOrigin: 2000 },
      { x: 2300, y: 250, w: 120, h: 30, type: "stone" },
      { x: 2580, y: 180, w: 150, h: 30, type: "industrial" },
    ];
    const collectibles: Collectible[] = [
      { x: 80, y: 540, radius: 14, collected: false, storyIndex: 4, glowPhase: 0, type: "log" },
      { x: 590, y: 310, radius: 14, collected: false, storyIndex: 5, glowPhase: 0.7, type: "log" },
      { x: 1330, y: 180, radius: 14, collected: false, storyIndex: 6, glowPhase: 1.4, type: "log" },
      { x: 2040, y: 160, radius: 14, collected: false, storyIndex: 7, glowPhase: 2.1, type: "log" },
    ];
    const enemies: Enemy[] = [
      { x: 430, y: 410, w: 32, h: 44, dir: 1, speed: 2.8, patrolLeft: 410, patrolRight: 510, vy: 0, onGround: true, opacity: 0.9, type: "drone" },
      { x: 1120, y: 260, w: 32, h: 44, dir: -1, speed: 3.2, patrolLeft: 1100, patrolRight: 1220, vy: 0, onGround: true, opacity: 0.9, type: "drone" },
      { x: 1780, y: 240, w: 32, h: 44, dir: 1, speed: 3.5, patrolLeft: 1750, patrolRight: 1890, vy: 0, onGround: true, opacity: 0.9, type: "drone" },
    ];
    const portal: Portal = { x: 2620, y: 110, w: 50, h: 65, active: false, phase: 0 };
    const ambientParticles = Array.from({ length: 50 }, () => ({
      x: Math.random() * 2800, y: Math.random() * 740,
      vy: -(0.25 + Math.random() * 0.5),
      alpha: Math.random() * 0.4,
      size: 1 + Math.random() * 2.5,
    }));
    return {
      name: "The Deep Chasm",
      width: 2800, height: 760,
      spawnX: 60, spawnY: 510,
      platforms, collectibles, enemies, portal,
      bgColor: ["#020208", "#080814"],
      ambientParticles,
      introDialogue: [
        { speaker: "ELARA", text: "This sector... there's no solid ground. One slip and it's all over." },
        { speaker: "ELARA", text: "I have to light my way through the dark." }
      ],
      exitDialogue: LEVEL_EXITS[1],
    };
  }
  // Level 3
  const platforms: Platform[] = [
    { x: 0, y: 600, w: 200, h: 40, type: "industrial" },
    { x: 250, y: 500, w: 60, h: 20, type: "crumbling", crumble: 0 },
    { x: 400, y: 400, w: 60, h: 20, type: "moving", moveDir: 1, moveRange: 100, moveOrigin: 400 },
    { x: 600, y: 300, w: 60, h: 20, type: "crumbling", crumble: 0 },
    { x: 800, y: 250, w: 50, h: 20, type: "industrial" },
    { x: 1000, y: 350, w: 60, h: 20, type: "moving", moveDir: -1, moveRange: 120, moveOrigin: 1000 },
    { x: 1250, y: 450, w: 50, h: 20, type: "crumbling", crumble: 0 },
    { x: 1500, y: 300, w: 60, h: 20, type: "moving", moveDir: 1, moveRange: 150, moveOrigin: 1500 },
    { x: 1800, y: 200, w: 50, h: 20, type: "industrial" },
    { x: 2100, y: 150, w: 40, h: 20, type: "crumbling", crumble: 0 },
    { x: 2400, y: 100, w: 200, h: 30, type: "industrial" },
  ];
  const collectibles: Collectible[] = [
    { x: 100, y: 560, radius: 14, collected: false, storyIndex: 8, glowPhase: 0, type: "log" },
    { x: 825, y: 210, radius: 16, collected: false, storyIndex: 8, glowPhase: 0, type: "log" },
  ];
  const enemies: Enemy[] = [
    { x: 400, y: 360, w: 35, h: 48, dir: 1, speed: 4.5, patrolLeft: 350, patrolRight: 550, vy: 0, onGround: true, opacity: 0.95, type: "stalker" },
    { x: 1500, y: 260, w: 35, h: 48, dir: 1, speed: 5.2, patrolLeft: 1450, patrolRight: 1650, vy: 0, onGround: true, opacity: 0.95, type: "stalker" },
  ];
  const portal: Portal = { x: 2450, y: 30, w: 55, h: 70, active: false, phase: 0 };
  const ambientParticles = Array.from({ length: 60 }, () => ({
    x: Math.random() * 2700, y: Math.random() * 760,
    vy: -(0.3 + Math.random() * 0.6),
    alpha: Math.random() * 0.5,
    size: 1 + Math.random() * 3,
  }));
  return {
    name: "The Void Ascent",
    width: 2700, height: 780,
    spawnX: 60, spawnY: 540,
    platforms, collectibles, enemies, portal,
    bgColor: ["#000000", "#050510"],
    ambientParticles,
    introDialogue: [
      { speaker: "ELARA", text: "The final climb. I must illuminate every platform to find my way." },
      { speaker: "VOICE", text: "Many have tried. None have seen the sun." }
    ],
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
    const LANTERN_RADIUS = 180;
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
          plat.x += plat.moveDir * 1.0;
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
            plat.isLit = true; // New: Light up platform on touch

            if (plat.type === "crumbling" && plat.crumble !== undefined) {
              plat.crumble = Math.min(1, plat.crumble + 0.015);
              if (plat.crumble >= 1) {
                plat.w = 0; // collapsed
              }
            }

            // Ride moving platform
            if (plat.type === "moving" && plat.moveDir !== undefined) {
              g.player.x += plat.moveDir * 1.0;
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
        g.player.hitFlash = 40;
        setLives(g.lives);
        if (g.lives <= 0) {
          stateRef.current = "gameOver";
          setGameState("gameOver");
        } else {
          // Reset position to spawn
          g.player.x = g.level.spawnX;
          g.player.y = g.level.spawnY;
          g.player.vx = 0;
          g.player.vy = 0;
          g.invincible = 90;
          
          // Ensure we are in playing state
          stateRef.current = "playing";
          setGameState("playing");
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
        }
      }

      // Portal
      const allLit = g.level.platforms.every(p => p.isLit || p.w === 0);
      const allCollected = g.level.collectibles.every(c => c.collected);
      g.level.portal.active = allLit && allCollected;
      g.level.portal.phase += 0.05;

      if (allLit && allCollected && 
        rectCollide(g.player.x, g.player.y, g.player.w, g.player.h,
          g.level.portal.x, g.level.portal.y, g.level.portal.w, g.level.portal.h)) {
        
        if (!g.exitDialogueDone) {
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
      const isLit = plat.isLit;

      if (plat.type === "industrial") {
        ctx.fillStyle = isLit ? "#2a2a44" : "#1a1a24";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = isLit ? "#4a4a64" : "#2a2a34";
        ctx.fillRect(x, y, plat.w, 4);
        if (isLit) {
          ctx.shadowBlur = 15;
          ctx.shadowColor = "rgba(100, 149, 237, 0.5)";
        }
        // Metal grating texture
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        for (let i = 0; i < plat.w; i += 10) {
          ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + plat.h); ctx.stroke();
        }
        ctx.shadowBlur = 0;
      } else if (plat.type === "vent") {
        ctx.fillStyle = isLit ? "#334" : "#2a2a3a";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = isLit ? "#445" : "#3a3a4e";
        ctx.fillRect(x, y, plat.w, 4);
        // Blue glowing vents
        ctx.fillStyle = isLit ? "rgba(0,180,255,0.4)" : "rgba(0,180,255,0.1)";
        ctx.fillRect(x + 5, y + 6, plat.w - 10, plat.h - 12);
      } else if (plat.type === "moving") {
        ctx.fillStyle = isLit ? "#4a3870" : "#3a2860";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = isLit ? "#6a4a9a" : "#5a3a8a";
        ctx.fillRect(x, y, plat.w, 4);
        ctx.fillStyle = isLit ? "rgba(160,100,255,0.6)" : "rgba(160,100,255,0.3)";
        ctx.fillRect(x, y, plat.w, 3);
      } else if (plat.type === "crumbling") {
        const alpha = 1 - crumbleFactor * 0.7;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = isLit ? "#4a3a2a" : "#3a2a1a";
        ctx.fillRect(x, y, plat.w, plat.h);
        ctx.fillStyle = isLit ? "#6a5a3a" : "#5a4a2a";
        ctx.fillRect(x, y, plat.w, 5);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = isLit ? "#3a3a4a" : "#2a2a3a";
        ctx.fillRect(x, y, plat.w, plat.h);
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

      // Ambient particles (atmospheric dust)
      for (const p of level.ambientParticles) {
        const sx = p.x - cx;
        const sy = p.y - cy;
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = "#8888ff";
        ctx.beginPath();
        ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Background details (pipes and wiring)
      ctx.strokeStyle = "rgba(40,40,60,0.3)";
      ctx.lineWidth = 4;
      for (let i = -100; i < level.width; i += 300) {
        const sx = i - cx;
        if (sx > -100 && sx < W + 100) {
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 50, H);
          ctx.stroke();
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
        const glow = 0.6 + Math.sin(col.glowPhase) * 0.4;
        const radGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, col.radius * 3);
        radGrad.addColorStop(0, `rgba(180,120,255,${glow * 0.4})`);
        radGrad.addColorStop(1, "rgba(180,120,255,0)");
        ctx.fillStyle = radGrad;
        ctx.beginPath(); ctx.arc(sx, sy, col.radius * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(200,160,255,${glow})`;
        ctx.beginPath(); ctx.arc(sx, sy, col.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "white"; ctx.font = "bold 12px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("📄", sx, sy);
      }

      // Portal
      const port = level.portal;
      const psx = port.x - cx;
      const psy = port.y - cy;
      if (port.active) {
        const portalGlow = 0.7 + Math.sin(port.phase) * 0.3;
        const pGrad = ctx.createRadialGradient(psx + port.w / 2, psy + port.h / 2, 5, psx + port.w / 2, psy + port.h / 2, port.w * 2);
        pGrad.addColorStop(0, `rgba(100,200,255,${portalGlow * 0.6})`);
        pGrad.addColorStop(1, "rgba(100,200,255,0)");
        ctx.fillStyle = pGrad; ctx.fillRect(psx - port.w, psy - port.h, port.w * 4, port.h * 4);
        ctx.strokeStyle = `rgba(150,220,255,${portalGlow})`; ctx.lineWidth = 3; ctx.strokeRect(psx, psy, port.w, port.h);
        ctx.fillStyle = `rgba(80,180,255,${portalGlow * 0.3})`; ctx.fillRect(psx, psy, port.w, port.h);
      } else {
        ctx.fillStyle = "rgba(40,40,50,0.5)"; ctx.fillRect(psx, psy, port.w, port.h);
        ctx.strokeStyle = "rgba(80,80,100,0.3)"; ctx.lineWidth = 2; ctx.strokeRect(psx, psy, port.w, port.h);
      }

      // Enemies
      for (const enemy of level.enemies) {
        const esx = enemy.x - cx;
        const esy = enemy.y - cy;
        if (esx < -80 || esx > W + 80) continue;
        const wobbleY = Math.sin(g.time * 0.08) * 2;
        ctx.globalAlpha = enemy.opacity;
        if (enemy.type === "shadow") {
          ctx.fillStyle = "rgba(20,0,40,0.9)";
          ctx.beginPath(); ctx.ellipse(esx + enemy.w / 2, esy + enemy.h / 2 + wobbleY, enemy.w * 0.8, enemy.h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        } else if (enemy.type === "drone") {
          ctx.fillStyle = "#333"; ctx.fillRect(esx, esy + wobbleY, enemy.w, enemy.h);
          ctx.fillStyle = "#f00"; ctx.fillRect(esx + 10, esy + 10 + wobbleY, 5, 5);
        } else if (enemy.type === "stalker") {
          ctx.fillStyle = "rgba(0,0,0,0.95)"; ctx.fillRect(esx, esy, enemy.w, enemy.h);
          ctx.fillStyle = "#ff0000"; ctx.beginPath(); ctx.arc(esx + enemy.w / 2, esy + enemy.h / 3, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Player
      const px = player.x - cx, py = player.y - cy;
      const flashAlpha = player.hitFlash > 0 ? (player.hitFlash % 8 < 4 ? 0.3 : 1) : 1;
      ctx.globalAlpha = flashAlpha * (g.invincible > 0 ? 0.6 : 1);
      // Character Body (Elara)
      ctx.fillStyle = "#2a4a8a"; ctx.fillRect(px, py + 14, player.w, player.h - 14);
      ctx.fillStyle = "#d8b89a"; ctx.beginPath(); ctx.arc(px + player.w / 2, py + 10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1a1a1a"; ctx.fillRect(px + player.w / 2 - 8, py - 4, 16, 6);
      ctx.globalAlpha = 1;

      // Lantern Light
      const lanternX = px + player.w / 2 + player.facing * 16, lanternY = py + 22;
      const pulse = 1 + Math.sin(player.lanternPhase) * 0.1;
      const lanternGrad = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, LANTERN_RADIUS * pulse);
      lanternGrad.addColorStop(0, "rgba(255,220,100,0.3)");
      lanternGrad.addColorStop(0.5, "rgba(255,180,40,0.1)");
      lanternGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lanternGrad; ctx.beginPath(); ctx.arc(lanternX, lanternY, LANTERN_RADIUS * pulse, 0, Math.PI * 2); ctx.fill();
      // Lantern Object
      ctx.fillStyle = "#c8a020"; ctx.fillRect(lanternX - 4, lanternY - 6, 8, 12);
      ctx.fillStyle = "#fff7a0"; ctx.fillRect(lanternX - 3, lanternY - 5, 6, 10);

      // Vignette
      const vigGrad = ctx.createRadialGradient(px + player.w / 2, py + player.h / 2, LANTERN_RADIUS * 0.5 * pulse, px + player.w / 2, py + player.h / 2, W);
      vigGrad.addColorStop(0, "rgba(0,0,0,0)"); vigGrad.addColorStop(0.7, "rgba(0,0,0,0.7)"); vigGrad.addColorStop(1, "rgba(0,0,0,0.98)");
      ctx.fillStyle = vigGrad; ctx.fillRect(0, 0, W, H);
    }

    let rafId: number;
    function loop() { if (!canvasRef.current) return; update(); draw(); rafId = requestAnimationFrame(loop); }
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, openDialogue, startLevel]);

  // Keyboard Listeners
  useEffect(() => {
    if (!gameRef.current) return;
    const onDown = (e: KeyboardEvent) => { if (gameRef.current) gameRef.current.keys[e.code] = true; };
    const onUp = (e: KeyboardEvent) => { if (gameRef.current) gameRef.current.keys[e.code] = false; };
    window.addEventListener("keydown", onDown); window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); };
  }, [gameState]);

  // ---- Screens ----
  if (gameState === "menu") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "#050510", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "serif", color: "#c8b8e8", textAlign: "center" }}>
        <h1 style={{ fontSize: 64, letterSpacing: 10, margin: "0 0 10px", color: "#e8d8ff" }}>WE NEED THE SURFACE</h1>
        <p style={{ fontSize: 16, color: "#8868b8", marginBottom: 50, fontStyle: "italic" }}>The world broke. We're going back to fix it.</p>
        <button onClick={startGame} style={{ background: "linear-gradient(135deg, #2a1a4a, #0a0a1a)", border: "1px solid #6848a8", color: "#e8d8ff", padding: "16px 64px", fontSize: 18, letterSpacing: 4, cursor: "pointer", fontFamily: "serif", textTransform: "uppercase" }}>Begin Ascension</button>
        <div style={{ marginTop: 60, fontSize: 13, color: "#604880" }}>WASD / ARROWS to Move & Jump • Collect Logs to open the Seal</div>
      </div>
    );
  }

  if (gameState === "gameOver") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "#0a0000", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "serif", color: "#e8b8b8" }}>
        <h2 style={{ fontSize: 48, margin: "0 0 20px" }}>LOST IN THE DEEP</h2>
        <button onClick={startGame} style={{ background: "transparent", border: "1px solid #682828", color: "#e8b8b8", padding: "12px 40px", fontSize: 16, cursor: "pointer", fontFamily: "serif" }}>Restart Ascent</button>
      </div>
    );
  }

  if (gameState === "victory") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "#f0f5ff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "serif", color: "#1a1a2a", textAlign: "center", padding: "0 40px" }}>
        <h1 style={{ fontSize: 64, margin: "0 0 20px" }}>THE SURFACE</h1>
        <p style={{ fontSize: 18, maxWidth: 700, lineHeight: 1.8, marginBottom: 40 }}>The sky was not blue. It was a chaotic, swirling gold of atmospheric scrubbers and ancient drones. But the air was real. Elara stood on the threshold. Humanity was no longer buried.</p>
        <div style={{ background: "rgba(0,0,0,0.05)", padding: 30, textAlign: "left", marginBottom: 40, width: "100%", maxWidth: 600 }}>
          <h3 style={{ fontSize: 14, textTransform: "uppercase", letterSpacing: 2, marginBottom: 15 }}>Recovered History:</h3>
          {collectedPages.map((p, i) => <p key={i} style={{ fontSize: 13, marginBottom: 10 }}>• {p}</p>)}
        </div>
        <button onClick={() => setGameState("menu")} style={{ background: "#1a1a2a", color: "#fff", padding: "14px 48px", border: "none", cursor: "pointer", fontSize: 16 }}>Return to Silence</button>
      </div>
    );
  }

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative", overflow: "hidden", background: "#000" }}>
      <canvas ref={canvasRef} width={window.innerWidth} height={window.innerHeight} style={{ display: "block" }} />
      <div style={{ position: "absolute", top: 20, left: 20, color: "#fff", fontFamily: "serif", zIndex: 10, background: "rgba(0,0,0,0.7)", padding: "10px 20px" }}>
        <div style={{ fontSize: 12, opacity: 0.7 }}>{gameRef.current?.level.name}</div>
        <div style={{ fontSize: 20 }}>LIVES: {Array(lives).fill("🕯️").join("")}</div>
        <div style={{ fontSize: 14 }}>LOGS: {levelCollected} / {levelTotal}</div>
      </div>
      {showPage && (
        <div onClick={() => setShowPage(null)} style={{ position: "absolute", bottom: 100, left: "50%", transform: "translateX(-50%)", background: "rgba(10,10,20,0.95)", border: "1px solid #484868", padding: "25px 40px", color: "#e8d8ff", maxWidth: 500, fontFamily: "serif", fontStyle: "italic", zIndex: 20, cursor: "pointer" }}>
          <div style={{ fontSize: 10, letterSpacing: 4, color: "#8868b8", marginBottom: 10 }}>ARCHIVE RECOVERED</div>
          {showPage}
          <div style={{ fontSize: 10, letterSpacing: 2, color: "#604880", marginTop: 15, textAlign: "center", fontStyle: "normal" }}>(Click to dismiss)</div>
        </div>
      )}
      {gameState === "dialogue" && dialogueLines.length > 0 && (
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "rgba(0,0,0,0.95)", borderTop: "2px solid #302848", padding: "30px 50px", color: "#e8d8ff", cursor: "pointer", zIndex: 30 }} onClick={advanceDialogue}>
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <div style={{ fontSize: 12, color: "#8868b8", marginBottom: 10, textTransform: "uppercase" }}>{dialogueLines[dialogueIdx]?.speaker}</div>
            <p style={{ fontSize: 18, fontFamily: "serif", fontStyle: "italic", lineHeight: 1.6 }}>{dialogueLines[dialogueIdx]?.text}</p>
            <div style={{ marginTop: 20, fontSize: 11, color: "#504870" }}>[ CLICK TO CONTINUE ]</div>
          </div>
        </div>
      )}
    </div>
  );
}
