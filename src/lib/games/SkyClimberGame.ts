// Game 11: Sky Climber (Endless Vertical Cloud Hopper & Sky Ascent)
import { BaseGame, type GameLevelDef } from './GameEngine';
import { getRandomWord } from '../wordLists';
import { soundEngine } from '../soundEngine';

interface CloudPlatform {
  id: number;
  x: number;
  y: number;
  word: string;
  typedIndex: number;
  cleared: boolean;
  type: 'normal' | 'storm' | 'star';
  size: number;
}

export class SkyClimberGame extends BaseGame {
  private clouds: CloudPlatform[] = [];
  private currentTarget: CloudPlatform | null = null;
  private climberX: number = 400;
  private climberTargetX: number = 400;
  private climberY: number = 380;
  private climberTargetY: number = 380;
  private cameraY: number = 0;
  private nextId: number = 1;
  private altitude: number = 0;
  private goalAltitude: number = 12;
  private idleTime: number = 0;

  public getLevels(): GameLevelDef[] {
    return [
      { level: 1, name: 'Treetop Forest Canopy', description: 'Hop onto floating cumulus clouds above the emerald forest.', targetWPM: 30, wordCount: 10, speed: 30 },
      { level: 2, name: 'Alpine Nimbus Heights', description: 'Bouncy clouds floating through high snow-capped mountain peaks.', targetWPM: 45, wordCount: 14, speed: 45 },
      { level: 3, name: 'Thunderstorm Lightning Ridge', description: 'Avoid crackling storm cloud hazards with quick typing precision.', targetWPM: 60, wordCount: 18, speed: 55 },
      { level: 4, name: 'Aurora Borealis Sky Zone', description: 'Vibrant neon aurora skies with drifting cosmic star platforms.', targetWPM: 75, wordCount: 22, speed: 70 },
      { level: 5, name: 'Stratosphere & Cosmic Crown', description: 'Ascend to the stars and touch the cosmic crown!', targetWPM: 90, wordCount: 28, speed: 85 }
    ];
  }

  private getClimberAnchorY(): number {
    return Math.round(this.height * 0.76);
  }

  private getCloudSpacingY(): number {
    return Math.max(46, Math.min(105, Math.round(this.height * 0.21)));
  }

  private getCloudScale(): number {
    return Math.max(0.68, Math.min(1.0, this.scaleRatio));
  }

  private getHorizontalBounds(): { minX: number; maxX: number } {
    const margin = Math.max(48, Math.round(78 * this.getCloudScale()));
    const usableMin = Math.min(margin, this.width * 0.25);
    const usableMax = Math.max(this.width - margin, this.width * 0.75);
    return {
      minX: Math.min(usableMin, usableMax - 10),
      maxX: Math.max(usableMax, usableMin + 10)
    };
  }

  private spawnCloudAt(y: number, levelNumber: number, x?: number): void {
    const cat = levelNumber === 1 ? 'easy' : levelNumber <= 3 ? 'medium' : 'space';
    const { minX, maxX } = this.getHorizontalBounds();
    const cx = x !== undefined ? Math.max(minX, Math.min(maxX, x)) : Math.random() * (maxX - minX) + minX;
    this.clouds.push({
      id: this.nextId++,
      x: cx,
      y,
      word: getRandomWord(cat, this.lang),
      typedIndex: 0,
      cleared: false,
      type: Math.random() < 0.25 ? 'star' : 'normal',
      size: 50 * this.getCloudScale()
    });
  }

  private ensureAheadClouds(levelNumber: number): void {
    const remainingGoal = Math.max(0, this.goalAltitude - this.altitude);
    const desiredAhead = Math.min(4, remainingGoal);
    const activeAbove = this.clouds.filter(c => !c.cleared && c.y <= this.climberTargetY + 12);
    const spacingY = this.getCloudSpacingY();

    while (activeAbove.length < desiredAhead) {
      const highestY = this.clouds.length > 0
        ? Math.min(...this.clouds.map(c => c.y))
        : this.climberTargetY - Math.max(44, Math.round(spacingY * 0.85));
      const nextY = this.clouds.length > 0 ? highestY - spacingY : highestY;
      this.spawnCloudAt(nextY, levelNumber);
      activeAbove.push(this.clouds[this.clouds.length - 1]);
    }
  }

  public initLevel(levelNumber: number): void {
    const lvl = this.getLevels()[levelNumber - 1] || this.getLevels()[0];
    this.goalAltitude = lvl.wordCount;
    this.altitude = 0;
    this.clouds = [];
    this.currentTarget = null;

    const anchorY = this.getClimberAnchorY();
    this.climberX = this.width / 2;
    this.climberTargetX = this.width / 2;
    this.climberY = anchorY;
    this.climberTargetY = anchorY;
    this.cameraY = 0;
    this.idleTime = 0;

    const spacingY = this.getCloudSpacingY();
    const firstCloudOffset = Math.max(48, Math.round(spacingY * 1.02));
    const { minX, maxX } = this.getHorizontalBounds();
    const leftX = minX + (maxX - minX) * 0.18;
    const rightX = minX + (maxX - minX) * 0.82;

    const initialCount = Math.min(4, this.goalAltitude);
    for (let i = 0; i < initialCount; i++) {
      const cx = (i % 2 === 0 ? leftX : rightX) + (Math.random() - 0.5) * 24;
      this.spawnCloudAt(anchorY - firstCloudOffset - i * spacingY, levelNumber, cx);
    }
  }

  public handleInputChar(char: string): void {
    soundEngine.playKey(char === ' ');

    if (this.currentTarget) {
      const next = this.currentTarget.word[this.currentTarget.typedIndex];
      if (next && this.matchesChar(char, next)) {
        this.currentTarget.typedIndex++;
        this.recordKeystroke(true);
        this.spawnSparks(this.currentTarget.x, this.currentTarget.y - this.cameraY, '#50e3c2', 4);

        if (this.currentTarget.typedIndex >= this.currentTarget.word.length) {
          this.lastWordCompletedTime = Date.now();
          this.bounceToCloud(this.currentTarget);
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

    const match = this.clouds
      .filter(c => !c.cleared && this.matchesFirstChar(c.word, char))
      .sort((a, b) => b.y - a.y)[0];

    if (match) {
      this.currentTarget = match;
      this.currentTarget.typedIndex = 1;
      this.recordKeystroke(true);
      this.spawnSparks(match.x, match.y - this.cameraY, '#50e3c2', 4);

      if (match.word.length === 1) {
        this.lastWordCompletedTime = Date.now();
        this.bounceToCloud(match);
        this.currentTarget = null;
      }
    } else {
      this.recordKeystroke(false);
    }
  }

  public handleBackspaceKey(): void {
    if (this.currentTarget && this.currentTarget.typedIndex > 0) {
      this.currentTarget.typedIndex--;
      if (this.currentTarget.typedIndex === 0) {
        this.currentTarget = null;
      }
      soundEngine.playKey();
    }
  }

  private bounceToCloud(cloud: CloudPlatform): void {
    this.lastWordCompletedTime = Date.now();
    cloud.cleared = true;
    soundEngine.playChime();
    const s = this.getCloudScale();
    this.climberTargetX = cloud.x;
    this.climberTargetY = cloud.y - 28 * s;
    this.spawnExplosion(cloud.x, cloud.y - this.cameraY, '#f9cb28', 20);
    this.addFloatingText(cloud.x, cloud.y - this.cameraY - 25 * s, '⭐ CLOUD BOUNCE! +70', '#f9cb28', this.width < 420 ? 14 : 18);

    this.altitude++;
    this.wordsCompletedInLevel++;
    this.score += 70;

    this.ensureAheadClouds(this.currentLevel);

    if (this.altitude >= this.goalAltitude) {
      this.triggerLevelClear();
    }
  }

  public override handleResize(): void {
    const prevWidth = this.width;
    super.handleResize();
    if (prevWidth <= 0 || !this.clouds) return;
    const scaleX = this.width / prevWidth;
    const { minX, maxX } = this.getHorizontalBounds();
    const clampX = (x: number) => Math.max(minX, Math.min(maxX, x));

    this.climberX = clampX(this.climberX * scaleX);
    this.climberTargetX = clampX(this.climberTargetX * scaleX);
    const cloudScale = this.getCloudScale();
    for (const cloud of this.clouds) {
      cloud.x = clampX(cloud.x * scaleX);
      cloud.size = 50 * cloudScale;
    }
    this.cameraY = this.climberY - this.getClimberAnchorY();
  }

  public updateGame(dt: number): void {
    this.idleTime += dt;

    // Smooth climber hop in both axes
    const hopFactor = Math.min(1, dt * 8);
    this.climberX += (this.climberTargetX - this.climberX) * hopFactor;
    this.climberY += (this.climberTargetY - this.climberY) * hopFactor;

    // Keep climber anchored near lower-third as altitude increases (cameraY decreases going up)
    const targetCameraY = this.climberY - this.getClimberAnchorY();
    this.cameraY += (targetCameraY - this.cameraY) * Math.min(1, dt * 5);

    // Clean up old clouds scrolled below viewport
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      if (this.clouds[i].y - this.cameraY > this.height + 100) {
        if (this.currentTarget === this.clouds[i]) this.currentTarget = null;
        this.clouds.splice(i, 1);
      }
    }

    this.ensureAheadClouds(this.currentLevel);
  }

  public renderGame(ctx: CanvasRenderingContext2D): void {
    // 1. Atmosphere Gradient (Transitions to deep cosmic blue/violet with altitude)
    const altRatio = Math.min(1.0, this.altitude / this.goalAltitude);
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    if (altRatio < 0.4) {
      sky.addColorStop(0, '#0284c7');
      sky.addColorStop(0.6, '#38bdf8');
      sky.addColorStop(1, '#bae6fd');
    } else if (altRatio < 0.8) {
      sky.addColorStop(0, '#311042');
      sky.addColorStop(0.5, '#6b21a8');
      sky.addColorStop(1, '#f472b6');
    } else {
      sky.addColorStop(0, '#030014');
      sky.addColorStop(0.6, '#1e0836');
      sky.addColorStop(1, '#4c1d95');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Drifting Distant Stars / Sparkles
    ctx.fillStyle = '#ffffff';
    const starW = Math.max(1, this.width);
    const starH = Math.max(1, this.height);
    for (let s = 0; s < 25; s++) {
      const rawX = s * 39 + this.idleTime * 2;
      const rawY = s * 23 - this.cameraY * 0.2;
      const sx = ((rawX % starW) + starW) % starW;
      const sy = ((rawY % starH) + starH) % starH;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // HUD Counter
    ctx.font = this.width < 420 ? 'bold 10px "Geist Mono", monospace' : 'bold 12px "Geist Mono", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    const hudText = this.width < 420
      ? `ALT: ${this.altitude * 100}M / ${this.goalAltitude * 100}M`
      : `ALTITUDE: ${this.altitude * 100} METERS [GOAL: ${this.goalAltitude * 100}M]`;
    ctx.fillText(hudText, this.width < 420 ? 12 : 24, this.width < 420 ? 18 : 25);

    // Starting Launch Cloud
    const cloudScale = this.getCloudScale();
    const baseCloudScreenY = (this.getClimberAnchorY() + 28 * cloudScale) - this.cameraY;
    if (baseCloudScreenY > -80 && baseCloudScreenY < this.height + 80) {
      this.drawCloudShape(ctx, this.width / 2, baseCloudScreenY, cloudScale, false, false);
    }

    // 2. Render Cloud Platforms
    for (const cloud of this.clouds) {
      this.renderCloudPlatform(ctx, cloud);
    }

    // 3. Render Climber Hero Character
    const screenClimberY = this.climberY - this.cameraY;
    this.renderClimberHero(ctx, this.climberX, screenClimberY);
  }

  private renderClimberHero(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    const isJumping = Math.abs(this.climberTargetY - this.climberY) > 5;
    const squash = isJumping ? 1.2 : 1.0;
    const s = this.getCloudScale();

    ctx.translate(x, y);
    ctx.scale((1 / squash) * s, squash * s);

    // Explorer Backpack (Red)
    ctx.fillStyle = '#e53e3e';
    ctx.fillRect(-14, -28, 6, 16);

    // Body (Cyan Jacket)
    ctx.fillStyle = '#0070f3';
    ctx.beginPath();
    ctx.arc(0, -18, 13, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#fcd3a1';
    ctx.beginPath();
    ctx.arc(0, -32, 10, 0, Math.PI * 2);
    ctx.fill();

    // Aviator Goggles & Yellow Cap
    ctx.fillStyle = '#f9cb28';
    ctx.fillRect(-10, -42, 20, 7);
    ctx.fillStyle = '#00dfd8';
    ctx.fillRect(-6, -35, 12, 4);

    // Propeller spinning atop cap
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    const propAngle = this.idleTime * 20;
    ctx.beginPath();
    ctx.moveTo(Math.cos(propAngle) * 12, -45);
    ctx.lineTo(-Math.cos(propAngle) * 12, -45);
    ctx.stroke();

    ctx.restore();
  }

  private drawCloudShape(ctx: CanvasRenderingContext2D, x: number, screenY: number, s: number, isStar: boolean, isTarget: boolean): void {
    ctx.save();
    ctx.translate(x, screenY);

    ctx.fillStyle = isStar ? '#fef3c7' : '#ffffff';
    ctx.shadowColor = isStar ? '#f59e0b' : 'rgba(0, 124, 240, 0.4)';
    ctx.shadowBlur = isTarget ? 18 : 8;

    ctx.beginPath();
    ctx.arc(-20 * s, 0, 18 * s, 0, Math.PI * 2);
    ctx.arc(0, -10 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(20 * s, 0, 18 * s, 0, Math.PI * 2);
    ctx.fill();

    if (isStar) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = `bold ${Math.round(16 * s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('⭐', 0, 5 * s);
    }

    ctx.restore();
  }

  private renderCloudPlatform(ctx: CanvasRenderingContext2D, c: CloudPlatform): void {
    const screenY = c.y - this.cameraY;
    if (screenY < -80 || screenY > this.height + 80) return;

    const s = this.getCloudScale();
    const isTarget = this.currentTarget === c;
    this.drawCloudShape(ctx, c.x, screenY, s, c.type === 'star', isTarget);

    // Word Badge
    const badgeFontSize = this.width < 420 ? 11 : 13;
    this.drawWordBadge(ctx, c.word, c.typedIndex, c.x, screenY - Math.round(32 * s), isTarget, '#50e3c2', badgeFontSize);
  }
}
