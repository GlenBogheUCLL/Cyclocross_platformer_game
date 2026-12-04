import type { Body } from "matter-js";
import { SURFACES } from "./course";
import type { GameSnapshot, TerrainZone } from "./types";

const TWO_PI = Math.PI * 2;

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 0;
  private height = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Unable to create a 2D canvas context.");
    this.context = context;
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  render(game: GameSnapshot): void {
    const ctx = this.context;
    const width = game.width;
    const height = game.height;
    const verticalOffset = game.verticalOffset;

    this.drawSky(game);
    this.drawParallax(game);

    ctx.save();
    ctx.translate(-game.cameraX, verticalOffset);
    this.drawCourse(game.zones, width, game.cameraX);
    this.drawCourseDetails(game.zones, game.cameraX, width);
    this.drawCheckpoints(game);
    this.drawCollectibles(game);
    this.drawObstacles(game);
    this.drawStartAndFinish(game);
    this.drawBike(game);
    ctx.restore();

    this.drawSpeedEffects(game);
    this.drawGrain();
  }

  private readonly resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private drawSky(game: GameSnapshot): void {
    const ctx = this.context;
    const sky = ctx.createLinearGradient(0, 0, 0, game.height);
    sky.addColorStop(0, "#c8ddd2");
    sky.addColorStop(0.46, "#e5e2c9");
    sky.addColorStop(0.72, "#f2cb91");
    sky.addColorStop(1, "#e5ae72");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, game.width, game.height);

    const glowX = game.width * 0.73;
    const glowY = game.height * 0.22;
    const glow = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, game.height * 0.48);
    glow.addColorStop(0, "rgba(255,244,204,.76)");
    glow.addColorStop(1, "rgba(255,244,204,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, game.width, game.height * 0.78);

    ctx.fillStyle = "rgba(255,255,255,.25)";
    ctx.beginPath();
    ctx.ellipse(glowX, glowY, 31, 31, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = "#fff1c8";
    ctx.beginPath();
    ctx.ellipse(glowX, glowY, 18, 18, 0, 0, TWO_PI);
    ctx.fill();
  }

  private drawParallax(game: GameSnapshot): void {
    const ctx = this.context;
    const horizon = game.height * 0.61;
    this.drawRidge(game, horizon - 52, 0.14, "#b2c5ab", 105, 290);
    this.drawRidge(game, horizon - 18, 0.24, "#829b7d", 78, 235);
    this.drawRidge(game, horizon + 16, 0.38, "#617c65", 56, 170);
    this.drawTreeLine(game, horizon + 40);
    ctx.fillStyle = "rgba(243,229,190,.34)";
    ctx.fillRect(0, horizon + 30, game.width, game.height - horizon - 30);
  }

  private drawRidge(game: GameSnapshot, baseline: number, parallax: number, color: string, amplitude: number, period: number): void {
    const ctx = this.context;
    const start = Math.floor(game.cameraX * parallax / period) * period - period;
    ctx.beginPath();
    ctx.moveTo(0, game.height);
    for (let x = start; x <= game.cameraX * parallax + game.width + period; x += period / 2) {
      const screenX = x - game.cameraX * parallax;
      const wave = Math.sin(x / 188) * 0.52 + Math.sin(x / 77) * 0.12;
      ctx.lineTo(screenX, baseline - wave * amplitude);
    }
    ctx.lineTo(game.width, game.height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  private drawTreeLine(game: GameSnapshot, baseline: number): void {
    const ctx = this.context;
    const start = Math.floor(game.cameraX * 0.54 / 76) * 76 - 76;
    for (let x = start; x < game.cameraX * 0.54 + game.width + 90; x += 76) {
      const screenX = x - game.cameraX * 0.54;
      const height = 45 + (Math.sin(x * 0.071) + 1) * 27;
      ctx.fillStyle = "#536d59";
      ctx.fillRect(screenX - 2, baseline - height * 0.25, 4, height * 0.55);
      ctx.fillStyle = "#45634f";
      ctx.beginPath();
      ctx.moveTo(screenX, baseline - height);
      ctx.lineTo(screenX - height * 0.34, baseline - height * 0.2);
      ctx.lineTo(screenX + height * 0.31, baseline - height * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(208,219,164,.18)";
      ctx.beginPath();
      ctx.arc(screenX - height * 0.08, baseline - height * 0.65, 8, 0, TWO_PI);
      ctx.fill();
    }
  }

  private drawCourse(zones: TerrainZone[], width: number, cameraX: number): void {
    const ctx = this.context;
    const left = cameraX - 250;
    const right = cameraX + width + 250;
    for (const zone of zones) {
      if (zone.end < left || zone.start > right) continue;
      const surface = SURFACES[zone.surface];
      const gradient = ctx.createLinearGradient(0, zone.points[0]!.y, 0, this.height + 600);
      gradient.addColorStop(0, surface.color);
      gradient.addColorStop(0.12, this.shade(surface.color, -18));
      gradient.addColorStop(1, this.shade(surface.color, -44));
      ctx.beginPath();
      const visiblePoints = this.sampleZone(zone, left, right);
      if (visiblePoints.length < 2) continue;
      ctx.moveTo(visiblePoints[0]!.x, visiblePoints[0]!.y);
      for (let i = 1; i < visiblePoints.length; i += 1) {
        const point = visiblePoints[i]!;
        ctx.lineTo(point.x, point.y);
      }
      ctx.lineTo(visiblePoints[visiblePoints.length - 1]!.x, this.height + 700);
      ctx.lineTo(visiblePoints[0]!.x, this.height + 700);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.beginPath();
      visiblePoints.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = surface.accent;
      ctx.lineWidth = zone.surface === "mud" ? 6 : 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "rgba(35,42,32,.30)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawCourseDetails(zones: TerrainZone[], cameraX: number, width: number): void {
    const ctx = this.context;
    const start = Math.floor((cameraX - 100) / 88) * 88;
    for (let x = start; x < cameraX + width + 100; x += 88) {
      const zone = zones.find((item) => x >= item.start && x <= item.end);
      if (!zone) continue;
      const y = this.zoneHeight(zone, x);
      const seed = Math.sin(x * 12.9898) * 43758.5453;
      const noise = seed - Math.floor(seed);
      if (zone.surface === "mud") {
        ctx.strokeStyle = `rgba(218,184,128,${0.12 + noise * 0.16})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x + noise * 24, y + 15 + noise * 18, 13 + noise * 15, 3, 0, 0, TWO_PI);
        ctx.stroke();
      } else if (zone.surface === "sand") {
        ctx.strokeStyle = "rgba(255,237,192,.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 16 + noise * 13);
        ctx.lineTo(x + 24 + noise * 25, y + 14 + noise * 14);
        ctx.stroke();
      } else if (zone.surface === "grass" || zone.surface === "hardpack") {
        ctx.strokeStyle = zone.surface === "grass" ? "rgba(198,218,156,.46)" : "rgba(255,231,186,.31)";
        ctx.lineWidth = 2;
        for (let blade = 0; blade < 4; blade += 1) {
          const bladeX = x + blade * 13 + noise * 8;
          ctx.beginPath();
          ctx.moveTo(bladeX, y + 2);
          ctx.lineTo(bladeX + (blade % 2 ? 3 : -2), y - 5 - noise * 6);
          ctx.stroke();
        }
      } else if (zone.surface === "rock") {
        ctx.fillStyle = `rgba(224,217,184,${0.18 + noise * 0.19})`;
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x + 9 + noise * 10, y + 2);
        ctx.lineTo(x + 14 + noise * 9, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    for (const zone of zones.filter((item) => item.surface === "stairs")) {
      for (let x = Math.max(zone.start, cameraX - 100); x < Math.min(zone.end, cameraX + width + 100); x += 80) {
        const y = this.zoneHeight(zone, x);
        ctx.fillStyle = "rgba(51,48,38,.22)";
        ctx.fillRect(x, y + 5, 76, 8);
        ctx.strokeStyle = "rgba(237,221,177,.48)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x + 72, y + 1);
        ctx.stroke();
      }
    }
  }

  private drawCheckpoints(game: GameSnapshot): void {
    const ctx = this.context;
    for (const checkpoint of game.checkpoints) {
      if (checkpoint.x < game.cameraX - 100 || checkpoint.x > game.cameraX + game.width + 100) continue;
      const y = this.zoneHeight(game.zones.find((zone) => checkpoint.x >= zone.start && checkpoint.x <= zone.end)!, checkpoint.x);
      ctx.strokeStyle = checkpoint.id <= game.lastCheckpoint.id ? "rgba(240,222,174,.85)" : "rgba(240,222,174,.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(checkpoint.x, y - 4);
      ctx.lineTo(checkpoint.x, y - 92);
      ctx.stroke();
      ctx.fillStyle = checkpoint.id <= game.lastCheckpoint.id ? "#e5d19c" : "#b9b69a";
      ctx.beginPath();
      ctx.moveTo(checkpoint.x + 1, y - 91);
      ctx.lineTo(checkpoint.x + 43, y - 80);
      ctx.lineTo(checkpoint.x + 1, y - 68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(26,38,32,.54)";
      ctx.font = "700 9px 'DM Mono', monospace";
      ctx.fillText(String(checkpoint.id).padStart(2, "0"), checkpoint.x + 9, y - 78);
    }
  }

  private drawCollectibles(game: GameSnapshot): void {
    const ctx = this.context;
    for (const token of game.collectibles) {
      if (token.collected || token.x < game.cameraX - 50 || token.x > game.cameraX + game.width + 50) continue;
      const bob = Math.sin(performance.now() * 0.003 + token.x) * 4;
      ctx.save();
      ctx.translate(token.x, token.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "rgba(243,216,137,.20)";
      ctx.fillRect(-18, -18, 36, 36);
      ctx.fillStyle = "#f4d788";
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeStyle = "#fff3c7";
      ctx.lineWidth = 2;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }

  private drawObstacles(game: GameSnapshot): void {
    const ctx = this.context;
    for (const obstacle of game.obstacles) {
      if (obstacle.cleared || obstacle.x < game.cameraX - 100 || obstacle.x > game.cameraX + game.width + 100) continue;
      const zone = game.zones.find((item) => obstacle.x >= item.start && obstacle.x <= item.end);
      if (!zone) continue;
      const ground = this.zoneHeight(zone, obstacle.x);
      if (obstacle.type === "barrier") {
        ctx.save();
        ctx.translate(obstacle.x, ground);
        ctx.fillStyle = "rgba(38,35,27,.24)";
        ctx.beginPath();
        ctx.ellipse(0, 1, 23, 5, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = "#8b573b";
        ctx.fillRect(-8, -obstacle.height, 16, obstacle.height);
        ctx.fillStyle = "#b77a4b";
        ctx.fillRect(-21, -obstacle.height - 8, 42, 10);
        ctx.fillStyle = "#d49a5e";
        ctx.fillRect(-18, -obstacle.height - 8, 36, 3);
        ctx.fillStyle = "rgba(247,220,166,.48)";
        ctx.fillRect(-16, -obstacle.height + 7, 3, 8);
        ctx.fillRect(13, -obstacle.height + 7, 3, 8);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(obstacle.x, ground - obstacle.height * 0.42);
        ctx.fillStyle = "#686d63";
        ctx.beginPath();
        ctx.moveTo(-20, 10);
        ctx.lineTo(-14, -obstacle.height * 0.42);
        ctx.lineTo(2, -obstacle.height);
        ctx.lineTo(18, -obstacle.height * 0.55);
        ctx.lineTo(22, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(226,223,195,.42)";
        ctx.beginPath();
        ctx.moveTo(-8, -obstacle.height * 0.45);
        ctx.lineTo(2, -obstacle.height + 6);
        ctx.lineTo(10, -obstacle.height * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawStartAndFinish(game: GameSnapshot): void {
    const ctx = this.context;
    const startY = this.zoneHeight(game.zones[0]!, 170);
    this.drawGate(ctx, 170, startY, "START", "#e7d89e");
    const finishZone = game.zones[game.zones.length - 1]!;
    const finishY = this.zoneHeight(finishZone, game.finishX);
    this.drawGate(ctx, game.finishX, finishY, "FINISH", "#fff1cf");
    ctx.fillStyle = "rgba(244,235,206,.88)";
    const tile = 15;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        if ((row + col) % 2 === 0) ctx.fillRect(game.finishX - 3 + col * tile, finishY - row * tile, tile, tile);
      }
    }
  }

  private drawGate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, color: string): void {
    ctx.strokeStyle = "rgba(40,52,43,.62)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 118);
    ctx.lineTo(x + 52, y - 118);
    ctx.lineTo(x + 52, y);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(x + 3, y - 119, 46, 22);
    ctx.fillStyle = "#293b31";
    ctx.font = "800 8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 26, y - 105);
    ctx.textAlign = "start";
  }

  private drawBike(game: GameSnapshot): void {
    if (game.mode === "running" && game.bike.runner) {
      this.drawRunner(game.bike.runner);
      this.drawCarriedBike(game.bike.runner.position.x, game.bike.runner.position.y, game.bike.runner.velocity.x, game.vaulting);
      return;
    }

    const { chassis, frontWheel, rearWheel } = game.bike;
    this.drawWheel(rearWheel);
    this.drawWheel(frontWheel);
    const ctx = this.context;
    const rear = rearWheel.position;
    const front = frontWheel.position;
    const crank = { x: (rear.x + front.x) * 0.5, y: (rear.y + front.y) * 0.5 };
    const head = { x: chassis.position.x + Math.cos(chassis.angle) * 26, y: chassis.position.y + Math.sin(chassis.angle) * 26 };
    const seat = { x: chassis.position.x - Math.cos(chassis.angle) * 20, y: chassis.position.y - Math.sin(chassis.angle) * 20 };

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#e3d39e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rear.x, rear.y);
    ctx.lineTo(seat.x, seat.y);
    ctx.lineTo(crank.x, crank.y);
    ctx.lineTo(rear.x, rear.y);
    ctx.moveTo(seat.x, seat.y);
    ctx.lineTo(head.x, head.y);
    ctx.lineTo(crank.x, crank.y);
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(front.x, front.y);
    ctx.stroke();
    ctx.strokeStyle = "#bd7450";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(head.x - 3, head.y - 1);
    ctx.lineTo(head.x + 10, head.y - 3);
    ctx.moveTo(seat.x - 3, seat.y - 3);
    ctx.lineTo(seat.x + 5, seat.y - 3);
    ctx.stroke();
    ctx.fillStyle = "#e7d89e";
    ctx.beginPath();
    ctx.arc(crank.x, crank.y, 5, 0, TWO_PI);
    ctx.fill();
    this.drawRider(chassis, seat, head, game.hopCharge);
    ctx.restore();
  }

  private drawWheel(wheel: Body): void {
    const ctx = this.context;
    const radius = 19;
    ctx.save();
    ctx.translate(wheel.position.x, wheel.position.y);
    ctx.rotate(wheel.angle);
    ctx.fillStyle = "#20342f";
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = "#d4d0b1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = "rgba(222,221,190,.64)";
    ctx.lineWidth = 1;
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = spoke * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 4, Math.sin(angle) * 4);
      ctx.lineTo(Math.cos(angle) * (radius - 4), Math.sin(angle) * (radius - 4));
      ctx.stroke();
    }
    ctx.fillStyle = "#e4d59e";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  private drawRider(chassis: Body, seat: { x: number; y: number }, head: { x: number; y: number }, hopCharge: number): void {
    const ctx = this.context;
    const lean = Math.max(-1, Math.min(1, chassis.velocity.x / 9)) * 3;
    const hip = { x: seat.x - 2 + lean, y: seat.y - 8 };
    const shoulder = { x: head.x - 7, y: head.y - 30 - hopCharge * 3 };
    const helmet = { x: shoulder.x + 9, y: shoulder.y - 8 };
    ctx.strokeStyle = "#273c36";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(shoulder.x, shoulder.y);
    ctx.stroke();
    ctx.strokeStyle = "#c46e4a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(seat.x + 13, seat.y + 9);
    ctx.lineTo(chassis.position.x + 7, chassis.position.y + 11);
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(seat.x - 11, seat.y + 10);
    ctx.lineTo(chassis.position.x - 13, chassis.position.y + 8);
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(head.x + 9, head.y + 5);
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(head.x + 19, head.y - 5);
    ctx.stroke();
    ctx.fillStyle = "#e4d3a1";
    ctx.beginPath();
    ctx.arc(helmet.x, helmet.y, 8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = "#b96444";
    ctx.fillRect(helmet.x - 5, helmet.y - 8, 13, 4);
    ctx.fillStyle = "#283b34";
    ctx.fillRect(helmet.x + 5, helmet.y + 1, 7, 2);
  }

  private drawRunner(runner: Body): void {
    const ctx = this.context;
    const x = runner.position.x;
    const y = runner.position.y;
    const stride = Math.sin(performance.now() * 0.018 + x * 0.2) * Math.min(10, Math.abs(runner.velocity.x) * 1.6);
    ctx.save();
    ctx.strokeStyle = "#293b35";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x + 3, y - 24);
    ctx.stroke();
    ctx.strokeStyle = "#bf6e4a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 3, y - 24);
    ctx.lineTo(x + 11, y - 14);
    ctx.lineTo(x + 12 + stride, y);
    ctx.moveTo(x + 2, y - 24);
    ctx.lineTo(x - 7, y - 13);
    ctx.lineTo(x - 12 - stride, y);
    ctx.moveTo(x + 2, y - 22);
    ctx.lineTo(x + 13, y - 35);
    ctx.lineTo(x + 23, y - 39);
    ctx.moveTo(x + 2, y - 22);
    ctx.lineTo(x - 10, y - 18);
    ctx.stroke();
    ctx.fillStyle = "#e4d3a1";
    ctx.beginPath();
    ctx.arc(x + 3, y - 43, 9, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = "#b96444";
    ctx.fillRect(x - 4, y - 50, 15, 5);
    ctx.restore();
  }

  private drawCarriedBike(x: number, y: number, speed: number, vaulting: boolean): void {
    const ctx = this.context;
    const pivotY = y - 39;
    const angle = vaulting ? -0.12 : Math.max(-0.12, Math.min(0.14, speed * 0.018));
    ctx.save();
    ctx.translate(x + 2, pivotY);
    ctx.rotate(angle);
    for (const wheelX of [-30, 30]) {
      ctx.fillStyle = "#20342f";
      ctx.beginPath();
      ctx.arc(wheelX, 0, 13, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = "#d4d0b1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wheelX, 0, 9, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.strokeStyle = "#e3d39e";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-9, -15);
    ctx.lineTo(12, 0);
    ctx.lineTo(-30, 0);
    ctx.moveTo(-9, -15);
    ctx.lineTo(11, -18);
    ctx.lineTo(30, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.restore();
  }

  private drawSpeedEffects(game: GameSnapshot): void {
    if (Math.abs(game.bike.speed) < 6.5) return;
    const ctx = this.context;
    const intensity = Math.min(0.2, (Math.abs(game.bike.speed) - 6.5) * 0.035);
    ctx.strokeStyle = `rgba(255,255,235,${intensity})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const y = (i * 97 + game.elapsed * 640) % Math.max(1, game.height);
      const x = (i * 157 + game.elapsed * 180) % Math.max(1, game.width);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 20 + game.bike.speed * 3, y - 5);
      ctx.stroke();
    }
  }

  private drawGrain(): void {
    const ctx = this.context;
    ctx.fillStyle = "rgba(35,43,35,.035)";
    const step = 37;
    for (let y = 0; y < this.height; y += step) {
      for (let x = 0; x < this.width; x += step) {
        if ((x * 3 + y * 7) % 5 === 0) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  private sampleZone(zone: TerrainZone, left: number, right: number): Array<{ x: number; y: number }> {
    const from = Math.max(zone.start, left);
    const to = Math.min(zone.end, right);
    if (from >= to) return [];
    const step = 24;
    const points = [{ x: from, y: this.zoneHeight(zone, from) }];
    for (let x = Math.ceil(from / step) * step; x < to; x += step) {
      points.push({ x, y: this.zoneHeight(zone, x) });
    }
    points.push({ x: to, y: this.zoneHeight(zone, to) });
    return points;
  }

  private zoneHeight(zone: TerrainZone, x: number): number {
    const index = zone.points.findIndex((point, i) => zone.points[i + 1] !== undefined && x >= point.x && x <= zone.points[i + 1]!.x);
    const from = zone.points[Math.max(0, index)]!;
    const to = zone.points[Math.min(zone.points.length - 1, Math.max(1, index + 1))]!;
    const t = to.x === from.x ? 0 : Math.max(0, Math.min(1, (x - from.x) / (to.x - from.x)));
    return from.y + (to.y - from.y) * t;
  }

  private shade(hex: string, amount: number): string {
    const value = Number.parseInt(hex.slice(1), 16);
    const red = Math.max(0, Math.min(255, (value >> 16) + amount));
    const green = Math.max(0, Math.min(255, ((value >> 8) & 0xff) + amount));
    const blue = Math.max(0, Math.min(255, (value & 0xff) + amount));
    return `rgb(${red}, ${green}, ${blue})`;
  }
}
