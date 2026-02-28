# Beneath the Surface — Mysterious 2D Game

## Project Overview
A mysterious 2D side-scrolling story game built with React + HTML5 Canvas 2D. The player descends through underground caves uncovering a dark narrative.

## Theme & Story
"Beneath the Surface" — Archaeologist Mira discovers a hidden underground shaft and descends into ancient darkness. She collects research journal pages left by previous explorers, uncovering that something ancient and sentient lives beneath reality itself.

## Architecture
- **Frontend**: React + TypeScript, Canvas 2D rendering (no Three.js)
- **Backend**: Express.js server (minimal — serves the client)
- **Entry point**: `client/src/App.tsx` → `client/src/components/BeneathGame.tsx`

## Game Features
- 3 underground levels with increasing difficulty
- Atmospheric lantern light effect (radial gradient darkness overlay)
- Collectible story journal pages (4-5 per level)
- Shadow creature enemies with patrol AI
- Moving platforms and crumbling platforms
- Dialogue system for story narration
- 3 lives system
- Menu, playing, dialogue, level complete, game over, and victory states
- Story page popup when collecting journals
- Ambient particle effects (floating spores)

## Controls
- WASD / Arrow keys: move and jump
- Click: advance dialogue
- Collect all glowing pages → portal opens → reach portal to descend

## Level Design
- Level 1 — The Mine Shaft: Tutorial pacing, basic enemies
- Level 2 — The Buried City: More complex platforming, faster enemies
- Level 3 — The Ancient Chamber: Tight platforms, crumbling surfaces, final revelation

## File Structure
- `client/src/components/BeneathGame.tsx` — Full game (engine + rendering + UI)
- `client/src/App.tsx` — App entry
- `client/src/lib/stores/useAudio.tsx` — Audio store (available for future use)
- `client/public/sounds/` — background.mp3, hit.mp3, success.mp3

## Tech Stack
- React 18, TypeScript, Vite
- Canvas 2D API for all game rendering
- Zustand for state management (available)
- Express.js backend
