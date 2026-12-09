// Game 3: Retro 8-Bit Invaders (Classic CRT Pixel Arcade March)
import { BaseGame, type GameLevelDef } from './GameEngine';
import { getRandomWord } from '../wordLists';
import { soundEngine } from '../soundEngine';

interface PixelInvader {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  word: string;
  typedIndex: number;
  spriteFrame: number;
  color: string;
}

export class RetroInvadersGame extends BaseGame {
  private invaders: PixelInvader[] = [];
  private currentTarget: PixelInvader | null = null;
  private marchDir: number = 1;
  private stepTimer: number = 0.6;
  private stepInterval: number = 0.6;
  private nextId: number = 1;
  private wordsKilled: number = 0;
  private wordsRemaining: number = 0;
  private ufo: { x: number; y: number; word: string; typedIndex: number; active: boolean } | null = null;
  private ufoTimer: number = 8;
  private idleTime: number = 0;

  private getLayoutMetrics() {
    const compact = this.height < 320 || this.isMobile;
    const floorY = this.height - (compact ? 22 : 35);
    const bunkerY = floorY - (compact ? 16 : 25);
    const breachY = bunkerY - (compact ? 8 : 14);
    const ufoY = compact ? 18 : 34;
    const marginX = Math.min(Math.round(this.width * 0.2), this.isMobile ? 38 : 70);
    const startY = compact ? 52 : 84;
    const maxCols = this.width < 450 ? 2 : this.width < 700 ? 3 : 4;
    const maxRows = this.height < 320 ? 2 : 3;
    const rowSpacing = Math.max(36, Math.min(60, Math.floor((breachY - startY) * (maxRows === 2 ? 0.30 : 0.25))));
    const dropDistance = Math.max(8, Math.min(18, Math.round(this.height * 0.045)));
    const stepX = Math.max(8, Math.min(18, Math.round(this.width * 0.024)));
    const pxSize = compact ? 2 : 3;

    return {
      compact,
      floorY,
      bunkerY,
      breachY,
      ufoY,
      marginX,
      startY,
      maxCols,
      maxRows,
      rowSpacing,
      dropDistance,
      stepX,
      pxSize
    };
  }

  public getLevels(): GameLevelDef[] {
    return [
      { level: 1, name: 'Sector Alpha - Pixel March', description: 'Classic alien formation march. Type words to blast 8-bit invaders.', targetWPM: 30, wordCount: 9, speed: 20 },
      { level: 2, name: 'Accelerated Fleet Cadence', description: 'Invaders step faster and drop down more aggressively.', targetWPM: 45, wordCount: 12, speed: 30 },
      { level: 3, name: 'Mystery UFO Sector Scan', description: 'High value mystery flying saucers pass across the top.', targetWPM: 60, wordCount: 15, speed: 40 },
      { level: 4, name: 'Hyper Pixel Swarm', description: 'Dense multi-row formation with fast dropping cadence.', targetWPM: 75, wordCount: 18, speed: 50 },
      { level: 5, name: 'Invader Overlord Matrix', description: 'Final wave with ruthless step velocity and mystery UFO swarms!', targetWPM: 90, wordCount: 22, speed: 65 }
    ];
  }

  public initLevel(levelNumber: number): void {
    const lvl = this.getLevels()[levelNumber - 1] || this.getLevels()[0];
    this.wordsKilled = 0;
    this.wordsRemaining = lvl.wordCount;
    this.marchDir = 1;
    this.stepInterval = Math.max(0.28, (0.68 - levelNumber * 0.075) * (this.isMobile ? 1.35 : 1.0));
    this.stepTimer = this.stepInterval;
    this.invaders = [];
    this.currentTarget = null;
    this.ufo = null;
    this.ufoTimer = 8;
    this.idleTime = 0;

    this.spawnWave();
  }

  private spawnWave(): void {
    if (this.wordsRemaining <= 0) return;

    const m = this.getLayoutMetrics();
    const waveCount = Math.min(this.wordsRemaining, m.maxCols * m.maxRows);
    const numCols = Math.min(m.maxCols, waveCount);
    const rows = Math.ceil(waveCount / numCols);
    const usableW = Math.max(80, this.width - m.marginX * 2 - (this.isMobile ? 44 : 84));
    const colStep = numCols > 1 ? Math.min(this.isMobile ? 150 : 160, usableW / (numCols - 1)) : 0;
    const formationW = colStep * (numCols - 1);
    const startX = (this.width - formationW) / 2;
    const cat = this.currentLevel === 1 ? 'easy' : this.currentLevel <= 3 ? 'medium' : 'space';

    let spawned = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < numCols; c++) {
        if (spawned >= waveCount) break;
        const word = getRandomWord(cat, this.lang);
        this.invaders.push({
          id: this.nextId++,
          row: r,
          col: c,
          x: startX + c * colStep,
          y: m.startY + r * m.rowSpacing,
          word,
          typedIndex: 0,
          spriteFrame: 0,
          color: r === 0 ? '#ff0080' : r === 1 ? '#00dfd8' : '#f9cb28'
        });
        spawned++;
      }
    }
    this.wordsRemaining -= spawned;
  }

  public override handleResize(): void {
    const prevW = this.width;
    const prevH = this.height;
    super.handleResize();

    if (prevW <= 0 || prevH <= 0 || !this.invaders) return;
    const m = this.getLayoutMetrics();
    const ratioX = this.width / prevW;
    const ratioY = this.height / prevH;

    for (const inv of this.invaders) {
      inv.x = Math.max(m.marginX, Math.min(this.width - m.marginX, inv.x * ratioX));
      inv.y = Math.max(m.startY, Math.min(m.breachY - 16, inv.y * ratioY));
    }
    if (this.ufo && this.ufo.active) {
      this.ufo.x = this.ufo.x * ratioX;
      this.ufo.y = m.ufoY;
    }
  }

  public handleInputChar(char: string): void {
    soundEngine.playKey(char === ' ');

    // Check UFO priority if targeted
    if (this.ufo && this.ufo.active && this.currentTarget?.id === -99) {
      const next = this.ufo.word[this.ufo.typedIndex];
      if (this.matchesChar(char, next)) {
        this.ufo.typedIndex++;
        this.recordKeystroke(true);
        this.spawnSparks(this.ufo.x, this.ufo.y, '#f9cb28', 6);

        if (this.ufo.typedIndex >= this.ufo.word.length) {
          this.lastWordCompletedTime = Date.now();
          this.destroyUFO();
        }
      } else {
        if (char === ' ' && (this.ufo.typedIndex === 0 || Date.now() - this.lastWordCompletedTime < 1200)) {
          return;
        }
        this.recordKeystroke(false);
      }
      return;
    }

    if (this.currentTarget) {
      const next = this.currentTarget.word[this.currentTarget.typedIndex];
      if (this.matchesChar(char, next)) {
        this.currentTarget.typedIndex++;
        this.recordKeystroke(true);
        this.spawnSparks(this.currentTarget.x, this.currentTarget.y, '#50e3c2', 4);

        if (this.currentTarget.typedIndex >= this.currentTarget.word.length) {
          this.lastWordCompletedTime = Date.now();
          this.destroyInvader(this.currentTarget);
          this.currentTarget = null;
        }
      } else {
        if (char === ' ' && (this.currentTarget.typedIndex === 0 || Date.now() - this.lastWordCompletedTime < 1200)) {
          return;
        }
        this.recordKeystroke(false);
      }
      return;
    }

    if (char === ' ') return;

    // Match UFO first if first letter matches
    if (this.ufo && this.ufo.active && this.matchesFirstChar(this.ufo.word, char)) {
      this.ufo.typedIndex = 1;
      this.currentTarget = {
        id: -99,
        row: 0,
        col: 0,
        x: this.ufo.x,
        y: this.ufo.y,
        word: this.ufo.word,
        typedIndex: 1,
        spriteFrame: 0,
        color: '#f9cb28'
      };
      this.recordKeystroke(true);
      if (this.ufo.word.length === 1) {
        this.lastWordCompletedTime = Date.now();
        this.destroyUFO();
      }
      return;
    }

    const match = this.invaders
      .filter(i => this.matchesFirstChar(i.word, char))
      .sort((a, b) => b.y - a.y)[0];

    if (match) {
      this.currentTarget = match;
      this.currentTarget.typedIndex = 1;
      this.recordKeystroke(true);
      this.spawnSparks(match.x, match.y, '#50e3c2', 4);

      if (match.word.length === 1) {
        this.lastWordCompletedTime = Date.now();
        this.destroyInvader(match);
        this.currentTarget = null;
      }
    } else {
      this.recordKeystroke(false);
    }
  }

  public handleBackspaceKey(): void {
    if (this.currentTarget && this.currentTarget.typedIndex > 0) {
      this.currentTarget.typedIndex--;
      if (this.currentTarget.id === -99 && this.ufo) {
        this.ufo.typedIndex = this.currentTarget.typedIndex;
      }
      if (this.currentTarget.typedIndex === 0) {
        if (this.currentTarget.id === -99 && this.ufo) {
          this.ufo.typedIndex = 0;
        }
        this.currentTarget = null;
      }
      soundEngine.playKey();
    }
  }

  private destroyInvader(invader: PixelInvader): void {
    this.lastWordCompletedTime = Date.now();
    soundEngine.playExplosion();
    this.spawnExplosion(invader.x, invader.y, invader.color, 22);
    this.triggerScreenShake(0.12, 5);
    this.addFloatingText(invader.x, invader.y - 20, '+60 INVADER DESTROYED', '#50e3c2', 18);

    const idx = this.invaders.indexOf(invader);
    if (idx !== -1) this.invaders.splice(idx, 1);

    this.wordsKilled++;
    this.wordsCompletedInLevel++;
    this.score += 60;
    this.stepInterval = Math.max(0.14, this.stepInterval * 0.94); // Speed up as enemies die!

    this.advanceOrClearLevel();
  }

  private handleInvaderBreach(invader: PixelInvader): void {
    const idx = this.invaders.indexOf(invader);
    if (idx !== -1) this.invaders.splice(idx, 1);
    if (this.currentTarget === invader) {
      this.currentTarget = null;
    }

    this.spawnExplosion(invader.x, invader.y, '#ee0000', 22);
    this.addFloatingText(invader.x, Math.max(30, invader.y - 16), 'INVADER BREACH! -25 HP', '#ee0000', 18);
    this.takeDamage(25);

    if (this.state !== 'PLAYING') return;
    this.advanceOrClearLevel();
  }

  private advanceOrClearLevel(): void {
    if (this.state !== 'PLAYING') return;
    if (this.invaders.length === 0) {
      if (this.wordsRemaining > 0) {
        this.marchDir = 1;
        this.stepTimer = this.stepInterval;
        this.spawnWave();
        this.addFloatingText(this.width / 2, this.height * 0.3, '👾 NEXT WAVE INCOMING!', '#00dfd8', 18);
      } else {
        this.triggerLevelClear();
      }
    }
  }

  private destroyUFO(): void {
    this.lastWordCompletedTime = Date.now();
    if (this.ufo) {
      soundEngine.playVictory();
      this.spawnExplosion(this.ufo.x, this.ufo.y, '#f9cb28', 35);
      this.triggerFlash(0.15, 'rgba(249, 203, 40, 0.4)');
      this.addFloatingText(this.ufo.x, this.ufo.y + 18, '🛸 MYSTERY UFO! +250 BONUS', '#f9cb28', 22);
      this.score += 250;
      this.ufo.active = false;
      this.currentTarget = null;
    }
  }

  public updateGame(dt: number): void {
    this.idleTime += dt;
    const m = this.getLayoutMetrics();

    // UFO Flyby Cycle
    this.ufoTimer -= dt;
    if (this.ufoTimer <= 0 && (!this.ufo || !this.ufo.active)) {
      this.ufo = {
        x: -40,
        y: m.ufoY,
        word: getRandomWord('space', this.lang),
        typedIndex: 0,
        active: true
      };
      this.ufoTimer = Math.random() * 12 + 10;
    }

    if (this.ufo && this.ufo.active) {
      this.ufo.y = m.ufoY;
      this.ufo.x += 80 * this.speedScale * dt;
      if (this.currentTarget?.id === -99) {
        this.currentTarget.x = this.ufo.x;
        this.currentTarget.y = this.ufo.y;
      }
      if (this.ufo.x > this.width + 60) {
        this.ufo.active = false;
        if (this.currentTarget?.id === -99) this.currentTarget = null;
      }
    }

    if (this.invaders.length === 0) return;

    // Formation March Steps
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = this.stepInterval;
      soundEngine.playKey();

      const hitRight = this.marchDir > 0 && this.invaders.some(inv => inv.x + m.stepX >= this.width - m.marginX);
      const hitLeft = this.marchDir < 0 && this.invaders.some(inv => inv.x - m.stepX <= m.marginX);

      if (hitRight || hitLeft) {
        this.marchDir *= -1;
        for (let i = this.invaders.length - 1; i >= 0; i--) {
          const inv = this.invaders[i];
          inv.y += m.dropDistance;
          inv.spriteFrame = inv.spriteFrame === 0 ? 1 : 0;
          if (inv.y >= m.breachY) {
            this.handleInvaderBreach(inv);
            if (this.state !== 'PLAYING') return;
          }
        }
      } else {
        for (const inv of this.invaders) {
          inv.x += this.marchDir * m.stepX;
          inv.spriteFrame = inv.spriteFrame === 0 ? 1 : 0;
        }
      }
    }
  }

  public renderGame(ctx: CanvasRenderingContext2D): void {
    const m = this.getLayoutMetrics();

    // 1. Retro CRT Arcade Screen Background
    ctx.fillStyle = '#040608';
    ctx.fillRect(0, 0, this.width, this.height);

    // CRT Scanline Pattern
    ctx.fillStyle = 'rgba(0, 255, 128, 0.03)';
    for (let y = 0; y < this.height; y += 4) {
      ctx.fillRect(0, y, this.width, 1.5);
    }

    // Laser Defense Base Floor Line
    ctx.fillStyle = '#50e3c2';
    ctx.fillRect(0, m.floorY, this.width, 3);

    // Green Defense Bunker Shields at bottom (Responsive count and spacing)
    const bunkerCount = this.width < 450 ? 3 : 5;
    const bunkerW = m.compact ? 26 : 40;
    const bunkerH = m.compact ? 14 : 22;
    const notchW = m.compact ? 10 : 16;
    const notchH = m.compact ? 7 : 12;
    for (let b = 0; b < bunkerCount; b++) {
      const bx = (this.width / (bunkerCount + 1)) * (b + 1);
      ctx.fillStyle = '#48bb78';
      ctx.fillRect(bx - bunkerW / 2, m.bunkerY, bunkerW, bunkerH);
      ctx.fillStyle = '#040608';
      ctx.fillRect(bx - notchW / 2, m.bunkerY + bunkerH - notchH, notchW, notchH);
    }

    // 2. Render Mystery Flying Saucer UFO
    if (this.ufo && this.ufo.active) {
      ctx.save();
      const isUfoTarget = this.currentTarget?.id === -99;
      const ufoScale = m.compact ? 0.72 : 1.0;
      ctx.translate(this.ufo.x, this.ufo.y);
      ctx.scale(ufoScale, ufoScale);

      // UFO Saucer Hull (Red & Amber)
      ctx.fillStyle = '#ff0080';
      ctx.shadowColor = '#f9cb28';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pilot Glass Dome
      ctx.fillStyle = '#f9cb28';
      ctx.beginPath();
      ctx.arc(0, -5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // UFO Word Badge
      this.drawWordBadge(ctx, this.ufo.word, this.ufo.typedIndex, this.ufo.x, this.ufo.y + (m.compact ? 16 : 24), isUfoTarget, '#f9cb28', 13);
    }

    // 3. Render 8-Bit Pixel Invaders
    for (const inv of this.invaders) {
      this.renderPixelInvader(ctx, inv, m.pxSize, m.compact);
    }
  }

  private renderPixelInvader(ctx: CanvasRenderingContext2D, inv: PixelInvader, pxSize: number, compact: boolean): void {
    ctx.save();
    const isTarget = this.currentTarget === inv;
    ctx.fillStyle = inv.color;
    ctx.shadowColor = inv.color;
    ctx.shadowBlur = isTarget ? 14 : 5;

    // Classic 8x8 Pixel Bitmaps
    const frame0 = [
      [2,0],[5,0],[3,1],[4,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],
      [0,3],[1,3],[3,3],[4,3],[6,3],[7,3],[0,4],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],
      [2,5],[5,5],[1,6],[6,6],[0,7],[7,7]
    ];
    const frame1 = [
      [2,0],[5,0],[0,1],[7,1],[0,2],[2,2],[3,2],[4,2],[5,2],[7,2],
      [0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],
      [2,5],[5,5],[0,6],[2,6],[5,6],[7,6]
    ];

    const pixels = inv.spriteFrame === 0 ? frame0 : frame1;
    const halfSprite = pxSize * 4;
    const startX = inv.x - halfSprite;
    const startY = inv.y - halfSprite;

    for (const [px, py] of pixels) {
      ctx.fillRect(startX + px * pxSize, startY + py * pxSize, pxSize, pxSize);
    }
    ctx.shadowBlur = 0;
    ctx.restore();

    // Word Badge
    this.drawWordBadge(ctx, inv.word, inv.typedIndex, inv.x, inv.y + (compact ? 17 : 24), isTarget, '#50e3c2', 13);
  }
}
