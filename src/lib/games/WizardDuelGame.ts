// Game 14: Wizard Duel (Elemental Spellcaster Clash & Arcane Battles)
import { BaseGame, type GameLevelDef } from './GameEngine';
import { getRandomWord } from '../wordLists';
import { soundEngine } from '../soundEngine';

interface WizardOpponent {
  name: string;
  title: string;
  hp: number;
  castRate: number;
  robeColor: string;
  staffColor: string;
  element: 'fire' | 'frost' | 'thunder' | 'dark' | 'cosmic';
}

export class WizardDuelGame extends BaseGame {
  private wizardHp: number = 100;
  private wizardMaxHp: number = 100;
  private wizardLagHp: number = 100;
  private playerLagHp: number = 100;
  private castTimer: number = 4.5;
  private castInterval: number = 4.5;
  private currentIncantation: string = '';
  private typedIndex: number = 0;
  private spellType: 'fire' | 'frost' | 'lightning' = 'fire';
  private spellBeams: { x: number; y: number; tx: number; ty: number; color: string; life: number; maxLife: number }[] = [];
  private runicCircleAngle: number = 0;
  private idleTime: number = 0;
  private arcaneMotes: { x: number; y: number; angle: number; dist: number; speed: number; color: string }[] = [];

  private duelOpponents: WizardOpponent[] = [
    { name: 'Pyromancer Ignis', title: 'Infernal Flame Scholar', hp: 100, castRate: 5.5, robeColor: '#c53030', staffColor: '#ff4d4d', element: 'fire' },
    { name: 'Frost Witch Glacia', title: 'Arch-Sorceress of the Glacial Peak', hp: 140, castRate: 4.8, robeColor: '#2b6cb0', staffColor: '#00dfd8', element: 'frost' },
    { name: 'Stormcaller Zephyr', title: 'High Cleric of the Tempest', hp: 180, castRate: 4.2, robeColor: '#d69e2e', staffColor: '#f9cb28', element: 'thunder' },
    { name: 'Necromancer Malakor', title: 'Warlock of the Shadow Crypt', hp: 230, castRate: 3.6, robeColor: '#553c9a', staffColor: '#7928ca', element: 'dark' },
    { name: 'Grand Archmage Aurelius', title: 'Keeper of the Ancient Celestial Dragon', hp: 300, castRate: 3.0, robeColor: '#97266d', staffColor: '#ff0080', element: 'cosmic' }
  ];

  public getLevels(): GameLevelDef[] {
    return [
      { level: 1, name: 'Sanctum Spire - Pyromancer Ignis', description: 'Counter fire incantations before the flame meter expires.', targetWPM: 30, wordCount: 8, speed: 4.5, bossHealth: 100 },
      { level: 2, name: 'Glacial Cavern - Witch Glacia', description: 'Weave frost incantations to shatter ice shields (3.9s limit).', targetWPM: 45, wordCount: 12, speed: 3.9, bossHealth: 140 },
      { level: 3, name: 'Thunder Peak - Stormcaller Zephyr', description: 'Lightning-fast spell duels under crackling thunderbolts.', targetWPM: 60, wordCount: 15, speed: 3.3, bossHealth: 180 },
      { level: 4, name: 'Shadow Abyss - Malakor', description: 'Dispel dark necrotic curses draining your vital life force.', targetWPM: 75, wordCount: 18, speed: 2.8, bossHealth: 230 },
      { level: 5, name: 'Celestial Nexus - Grand Archmage', description: 'Final mystical clash against Archmage Aurelius and the Astral Dragon!', targetWPM: 90, wordCount: 22, speed: 2.3, bossHealth: 300 }
    ];
  }

  public initLevel(levelNumber: number): void {
    const opp = this.duelOpponents[levelNumber - 1] || this.duelOpponents[0];
    this.wizardHp = opp.hp;
    this.wizardMaxHp = opp.hp;
    this.wizardLagHp = opp.hp;
    this.playerLagHp = this.health;
    this.castInterval = this.getEffectiveCastInterval(opp);
    this.castTimer = this.castInterval + 1.5;
    this.spellBeams = [];
    this.idleTime = 0;

    // Arcane Motes orbiting player staff
    this.arcaneMotes = [];
    for (let i = 0; i < 6; i++) {
      this.arcaneMotes.push({
        x: 0,
        y: 0,
        angle: (i * Math.PI * 2) / 6,
        dist: Math.random() * 12 + 10,
        speed: Math.random() * 2 + 2,
        color: i % 2 === 0 ? '#50e3c2' : '#00dfd8'
      });
    }

    this.nextIncantation();
  }

  private nextIncantation(): void {
    const cat = this.currentLevel === 1 ? 'easy' : this.currentLevel <= 3 ? 'fantasy' : 'hard';
    this.currentIncantation = getRandomWord(cat, this.lang);
    this.typedIndex = 0;
    const types: ('fire' | 'frost' | 'lightning')[] = ['fire', 'frost', 'lightning'];
    this.spellType = types[Math.floor(Math.random() * types.length)];
  }

  public handleInputChar(char: string): void {
    soundEngine.playKey(char === ' ');

    const expected = this.currentIncantation[this.typedIndex];
    if (expected && this.matchesChar(char, expected)) {
      this.typedIndex++;
      this.recordKeystroke(true);
      soundEngine.playMagic();
      this.spawnSparks(this.playerX + this.beamOffsetX, this.spellY, this.getSpellColor(), 4);
      if (this.castTimer < this.castInterval) {
        this.castTimer = Math.min(this.castInterval, this.castTimer + 0.12);
      }

      if (this.typedIndex >= this.currentIncantation.length) {
        this.lastWordCompletedTime = Date.now();
        this.castSpell();
      }
    } else {
      if (char === ' ' && (this.typedIndex === 0 || Date.now() - this.lastWordCompletedTime < 1200)) {
        return;
      }
      this.recordKeystroke(false);
    }
  }

  public handleBackspaceKey(): void {
    if (this.typedIndex > 0) {
      this.typedIndex--;
      soundEngine.playKey();
    }
  }

  private getSpellColor(): string {
    return this.spellType === 'fire' ? '#ff4d4d' : this.spellType === 'frost' ? '#00dfd8' : '#f9cb28';
  }

  private launchBeam(fromX: number, toX: number, color: string): void {
    this.spellBeams.push({
      x: fromX,
      y: this.spellY,
      tx: toX,
      ty: this.spellY,
      color,
      life: 0.38,
      maxLife: 0.38
    });
  }

  private castSpell(): void {
    soundEngine.playMagic();
    const color = this.getSpellColor();
    const damage = 35;

    this.launchBeam(this.playerX + this.beamOffsetX, this.oppX - this.beamOffsetX, color);

    this.spawnExplosion(this.oppX, this.spellY, color, 30);
    this.triggerScreenShake(0.22, 9);
    this.triggerFlash(0.12, color);
    this.wizardHp -= damage;

    this.wordsCompletedInLevel++;
    this.score += 70;
    const textSize = this.width < 450 ? 15 : 22;
    this.addFloatingText(this.oppX, this.floatingTextY, `✨ ${this.spellType.toUpperCase()} BURST! -${damage} HP`, color, textSize);

    if (this.wizardHp <= 0) {
      this.wizardHp = 0;
      this.addFloatingText(this.width / 2, Math.max(55, this.height * 0.35), '🌟 SPELL DUEL WON! 🌟', '#f9cb28', this.width < 450 ? 20 : 30);
      this.triggerLevelClear();
      return;
    }

    this.castTimer = this.castInterval;
    this.nextIncantation();
  }

  private get floorHeight(): number {
    return Math.max(38, Math.min(85, Math.round(this.height * 0.18)));
  }

  private get floorY(): number {
    return this.height - this.floorHeight;
  }

  private get mageScale(): number {
    return Math.max(0.52, Math.min(1.0, (this.floorY - 46) / 130, this.width / 480));
  }

  private get spellY(): number {
    return this.floorY - Math.round(60 * this.mageScale);
  }

  private get beamOffsetX(): number {
    return Math.round(25 * this.mageScale);
  }

  private get floatingTextY(): number {
    const minY = this.height < 320 ? 48 : 66;
    return Math.max(minY, this.floorY - Math.round(105 * this.mageScale));
  }

  private getEffectiveCastInterval(opp: WizardOpponent): number {
    return opp.castRate * (this.isMobile ? 1.35 : 1.0);
  }

  public override handleResize(): void {
    const prevInterval = this.castInterval;
    super.handleResize();
    if (!this.duelOpponents || !prevInterval) return;
    const opp = this.duelOpponents[this.currentLevel - 1] || this.duelOpponents[0];
    const nextInterval = this.getEffectiveCastInterval(opp);
    if (Math.abs(nextInterval - prevInterval) > 0.01) {
      const ratio = this.castTimer / prevInterval;
      this.castInterval = nextInterval;
      this.castTimer = ratio * nextInterval;
    }
  }

  private get playerX(): number {
    const margin = Math.max(38, Math.round(65 * this.mageScale));
    return Math.max(margin, Math.round(this.width * 0.2));
  }

  private get oppX(): number {
    const margin = Math.max(38, Math.round(65 * this.mageScale));
    return Math.min(this.width - margin, Math.round(this.width * 0.8));
  }

  public updateGame(dt: number): void {
    this.idleTime += dt;
    this.runicCircleAngle += dt * 1.5;

    // Smooth Health Lag Bars
    if (this.wizardLagHp > this.wizardHp) {
      this.wizardLagHp = Math.max(this.wizardHp, this.wizardLagHp - dt * 50);
    }
    if (this.playerLagHp > this.health) {
      this.playerLagHp = Math.max(this.health, this.playerLagHp - dt * 40);
    }

    // Arcane Motes Update
    for (const m of this.arcaneMotes) {
      m.angle += m.speed * dt;
    }

    // Spell beams decay
    for (let i = this.spellBeams.length - 1; i >= 0; i--) {
      this.spellBeams[i].life -= dt;
      if (this.spellBeams[i].life <= 0) {
        this.spellBeams.splice(i, 1);
      }
    }

    // Opponent Cast Timer
    if (this.wizardHp > 0 && this.health > 0) {
      this.castTimer -= dt;
      if (this.castTimer <= 0) {
        this.castTimer = this.castInterval;
        this.takeDamage(25);
        const opp = this.duelOpponents[this.currentLevel - 1] || this.duelOpponents[0];
        this.launchBeam(this.oppX - this.beamOffsetX, this.playerX + this.beamOffsetX, opp.staffColor);
        this.spawnExplosion(this.playerX, this.spellY, opp.staffColor, 25);
        this.addFloatingText(this.playerX, this.floatingTextY, `CURSE STRIKE! -25 HP`, '#ee0000', this.width < 450 ? 14 : 20);
      }
    }
  }

  public renderGame(ctx: CanvasRenderingContext2D): void {
    const opp = this.duelOpponents[this.currentLevel - 1] || this.duelOpponents[0];

    // 1. Mystical Arcane Nexus Sky Canvas
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#06040d');
    sky.addColorStop(0.5, '#120b24');
    sky.addColorStop(1, '#24143d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Floating Starlight Nebula Particles in background
    ctx.fillStyle = '#ffffff';
    for (let s = 0; s < 25; s++) {
      const sx = (s * 37 + this.idleTime * 4) % this.width;
      const sy = (s * 19) % (this.height - 120);
      const sAlpha = Math.sin(this.idleTime * 2 + s) * 0.4 + 0.5;
      ctx.globalAlpha = Math.max(0.1, sAlpha);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1.0;

    // Astral Dragon Silhouette (Level 5 Boss)
    if (opp.element === 'cosmic') {
      const ds = this.mageScale;
      const dx = Math.min(this.oppX, this.width - 65 * ds);
      const dy = Math.max(this.height * 0.28, this.floorY - 135 * ds);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(ds, ds);
      ctx.fillStyle = 'rgba(255, 0, 128, 0.2)';
      ctx.shadowColor = '#ff0080';
      ctx.shadowBlur = 30 * ds;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.fill();
      // Glowing Dragon Horns
      ctx.fillStyle = '#ff0080';
      ctx.beginPath();
      ctx.moveTo(-40, -15);
      ctx.lineTo(-80, -65);
      ctx.lineTo(-30, -30);
      ctx.moveTo(40, -15);
      ctx.lineTo(80, -65);
      ctx.lineTo(30, -30);
      ctx.fill();
      ctx.restore();
    }

    // Arcane Platform Stone Floor
    const floorH = this.floorHeight;
    const floorY = this.floorY;
    ctx.fillStyle = '#1c152e';
    ctx.fillRect(0, floorY, this.width, floorH);
    ctx.fillStyle = '#7928ca';
    ctx.fillRect(0, floorY, this.width, 3);

    // Glowing Runic Circles on Floor (Player & Opponent - Responsive)
    this.drawRunicCircle(ctx, this.playerX, floorY, '#50e3c2', this.runicCircleAngle);
    this.drawRunicCircle(ctx, this.oppX, floorY, opp.staffColor, -this.runicCircleAngle);

    // 2. Health & Telemetry Bars UI (Responsive)
    const barWidth = Math.min(260, (this.width - 50) / 2);
    const barH = this.height < 320 ? 12 : 16;
    const topY = this.height < 320 ? 14 : 24;

    // Player Mana/Health (Left)
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(16, topY - 2, barWidth + 8, barH + 4);
    const pLagPct = Math.max(0, this.playerLagHp / this.maxHealth);
    ctx.fillStyle = '#ee0000';
    ctx.fillRect(20, topY, barWidth * pLagPct, barH);
    const pHealthPct = Math.max(0, this.health / this.maxHealth);
    ctx.fillStyle = '#00dfd8';
    ctx.fillRect(20, topY, barWidth * pHealthPct, barH);

    ctx.font = `bold ${this.width < 450 ? 9 : 11}px "Geist Mono", monospace`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(this.width < 450 ? `P1: ${this.health}` : `ARCHMAGE  ${this.health} / 100`, 24, topY + barH - 3);

    // Opponent Wizard Health (Right)
    const oppRightX = this.width - 20;
    const oppLeftX = oppRightX - barWidth;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(oppLeftX - 4, topY - 2, barWidth + 8, barH + 4);
    const oppLagPct = Math.max(0, this.wizardLagHp / this.wizardMaxHp);
    ctx.fillStyle = '#f9cb28';
    ctx.fillRect(oppRightX - barWidth * oppLagPct, topY, barWidth * oppLagPct, barH);
    const oppHealthPct = Math.max(0, this.wizardHp / this.wizardMaxHp);
    ctx.fillStyle = opp.staffColor;
    ctx.fillRect(oppRightX - barWidth * oppHealthPct, topY, barWidth * oppHealthPct, barH);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(this.width < 450 ? `${Math.floor(this.wizardHp)} HP` : `${opp.name}  ${Math.floor(this.wizardHp)} HP`, oppRightX - 4, topY + barH - 3);
    ctx.textAlign = 'left';

    // Opponent Cast Timer Bar
    const castPct = Math.min(1, Math.max(0, this.castTimer / this.castInterval));
    ctx.fillStyle = castPct < 0.35 ? '#ff0080' : '#f9cb28';
    ctx.fillRect(oppLeftX, topY + barH + 4, barWidth * castPct, 4);

    // 3. Render Player Wizard (Responsive: playerX)
    this.renderPlayerMage(ctx, this.playerX, floorY);

    // 4. Render Opponent Wizard (Responsive: oppX)
    this.renderOpponentMage(ctx, this.oppX, floorY, opp);

    // 5. Render Spell Beams & Clashing Lightning
    for (const beam of this.spellBeams) {
      ctx.save();
      const alpha = beam.life / beam.maxLife;
      ctx.globalAlpha = Math.max(0, alpha);

      // Core Laser Beam
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(beam.x, beam.y);
      ctx.lineTo(beam.tx, beam.ty);
      ctx.stroke();

      // Outer Glowing Energy Beam
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = 12;
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 20;
      ctx.stroke();

      // Spiral Helical Lightning
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      const segments = 16;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const bx = beam.x + (beam.tx - beam.x) * t;
        const by = beam.y + (beam.ty - beam.y) * t + Math.sin(t * Math.PI * 4 + this.idleTime * 15) * 14;
        if (s === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 6. Word Combat Prompt (Center Screen, clear of top HUD & mages)
    const promptY = Math.max(topY + barH + 26, Math.round(this.height * 0.36));
    const promptSize = this.width < 360 ? 13 : this.width < 450 ? 15 : 24;
    this.drawWordBadge(ctx, this.currentIncantation, this.typedIndex, this.width / 2, promptY, true, this.getSpellColor(), promptSize);
  }

  private drawRunicCircle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, angle: number): void {
    const s = this.mageScale;
    ctx.save();
    ctx.translate(x, y - 4 * s);
    ctx.scale(s, 0.35 * s); // Perspective oval

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;

    // Outer Circle
    ctx.beginPath();
    ctx.arc(0, 0, 55, 0, Math.PI * 2);
    ctx.stroke();

    // Inner Inscribed Square rotating
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(-35, -35, 70, 70);
    ctx.stroke();

    ctx.restore();
  }

  private renderPlayerMage(ctx: CanvasRenderingContext2D, x: number, floorY: number): void {
    const s = this.mageScale;
    ctx.save();
    const levitate = Math.sin(this.idleTime * 3) * 6 * s;
    const py = floorY - Math.round(20 * s) + levitate;

    ctx.translate(x, py);
    ctx.scale(s, s);

    // Flowing Robes (Indigo & Cyan Trim)
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.moveTo(-16, -65);
    ctx.lineTo(-24, 0);
    ctx.lineTo(24, 0);
    ctx.lineTo(16, -65);
    ctx.closePath();
    ctx.fill();

    // Gold Robe Trim
    ctx.strokeStyle = '#50e3c2';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Arcane Hood / Head
    ctx.fillStyle = '#1a365d';
    ctx.beginPath();
    ctx.arc(0, -75, 15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Eyes under hood
    ctx.fillStyle = '#50e3c2';
    ctx.shadowColor = '#50e3c2';
    ctx.shadowBlur = 8;
    ctx.fillRect(-6, -75, 4, 3);
    ctx.fillRect(2, -75, 4, 3);
    ctx.shadowBlur = 0;

    // Wizard Staff (Right hand)
    const staffX = 22;
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(staffX, -95);
    ctx.lineTo(staffX, 10);
    ctx.stroke();

    // Floating Crystal Orb atop staff
    ctx.fillStyle = this.getSpellColor();
    ctx.shadowColor = this.getSpellColor();
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(staffX, -102 + Math.sin(this.idleTime * 6) * 3, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Orbiting Arcane Motes
    for (const m of this.arcaneMotes) {
      const mx = staffX + Math.cos(m.angle) * m.dist;
      const my = -102 + Math.sin(m.angle) * m.dist * 0.4;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderOpponentMage(ctx: CanvasRenderingContext2D, x: number, floorY: number, opp: WizardOpponent): void {
    const s = this.mageScale;
    ctx.save();
    const levitate = Math.sin(this.idleTime * 3 + 1.5) * 6 * s;
    const py = floorY - Math.round(20 * s) + levitate;

    ctx.translate(x, py);
    ctx.scale(s, s);

    // Opponent Robes
    ctx.fillStyle = opp.robeColor;
    ctx.beginPath();
    ctx.moveTo(-16, -65);
    ctx.lineTo(-24, 0);
    ctx.lineTo(24, 0);
    ctx.lineTo(16, -65);
    ctx.closePath();
    ctx.fill();

    // Trim
    ctx.strokeStyle = opp.staffColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head / Hood
    ctx.fillStyle = '#171923';
    ctx.beginPath();
    ctx.arc(0, -75, 15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Eyes
    ctx.fillStyle = opp.staffColor;
    ctx.shadowColor = opp.staffColor;
    ctx.shadowBlur = 8;
    ctx.fillRect(-6, -75, 4, 3);
    ctx.fillRect(2, -75, 4, 3);
    ctx.shadowBlur = 0;

    // Opponent Staff (Left side: -22)
    const staffX = -22;
    ctx.strokeStyle = '#4a5568';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(staffX, -95);
    ctx.lineTo(staffX, 10);
    ctx.stroke();

    // Crystal Orb
    ctx.fillStyle = opp.staffColor;
    ctx.shadowColor = opp.staffColor;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(staffX, -102 + Math.sin(this.idleTime * 6 + 2) * 3, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }
}
