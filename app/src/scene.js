// Firefighter Spelling — canvas renderer (twilight city, lit burning tower, truck + ladder, hose spray, Grandma).
import { roundRect } from "./kit/ui.js";
import { ease, clamp, lerp } from "./kit/fx.js";
import { WINDOWS } from "./rules.js";

const IMG = {};
for (const k of ["fireman", "grandma", "hug", "truck", "helicopter", "flames"]) {
  const i = new Image();
  i.decoding = "async";
  i.src = `./textures/${k}.webp`;
  IMG[k] = i;
}
const ok = (i) => i && i.complete && i.naturalWidth > 0;
const FONT = "Fredoka, system-ui, sans-serif";

export function createScene(stage, S, fx) {
  const g = stage.g;
  let bg = null, bgKey = "";
  let brickTex = null, brickKey = "";
  const smoke = [], embers = [], steam = [];
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: i * 0.21,
    y: 0.08 + (i % 3) * 0.075,
    w: 90 + (i % 3) * 45,
    h: 22 + (i % 2) * 12,
    spd: 0.004 + (i % 3) * 0.002,
  }));
  let shoot = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, next: 3.5 };
  let L = null;

  function layout() {
    const w = stage.w, h = stage.h;
    const compactH = h < 450;
    const narrow = w < 520;
    const floors = Math.max(1, S.floors || 3);
    const top = compactH ? 82 : h < 560 ? 102 : 122;
    const groundY = h - clamp(h * (compactH ? 0.11 : 0.095), compactH ? 34 : 42, 76);
    const leftLane = clamp(w * (narrow ? 0.22 : compactH ? 0.26 : 0.3), narrow ? 72 : 96, 390);
    const pad = narrow ? 8 : compactH ? 16 : 36;
    const bw = Math.min(w - leftLane - pad, 640);
    const bx = leftLane + Math.max(0, (w - leftLane - pad - bw) / 2);
    const gH = clamp(h * (compactH ? 0.14 : 0.145), compactH ? 42 : 62, 148);
    const lobby = clamp(h * (compactH ? 0.055 : 0.055), compactH ? 18 : 26, 52);
    const availH = Math.max(80, groundY - top - gH - lobby - 12);
    const floorH = clamp(availH / floors, compactH ? 24 : 30, 106);
    const bh = floorH * floors + lobby + 10;
    const by = groundY - bh;
    const wp = clamp(bw * 0.026, 4, 14);
    const ww = (bw - wp * (WINDOWS + 1)) / WINDOWS;
    const wh = Math.min(floorH * 0.82, ww * 1.18);
    const truckW = clamp(leftLane * 1.05, narrow ? 96 : 120, 320), truckH = truckW / 3;
    const tIn = S.phase === "truck" ? ease.outCubic(clamp(S.truckT / 2.2, 0, 1)) : 1;
    const truckX = lerp(-truckW - 24, Math.max(4, bx - truckW * 0.92), tIn);
    return {
      w, h, compactH, narrow, floors, top, groundY, bx, by, bw, bh, floorH, lobby,
      wp, ww, wh, gH, truckW, truckH, truckX, truckY: groundY - truckH,
    };
  }

  const floorTop = (f) => L.groundY - L.lobby - (f + 1) * L.floorH;
  const floorMidY = (f) => (f >= L.floors ? L.by - L.gH * 0.35 : floorTop(f) + L.floorH * 0.5);

  function windowRect(f, i) {
    L = L || layout();
    const y = floorTop(f) + (L.floorH - L.wh) * 0.5;
    return { x: L.bx + L.wp + i * (L.ww + L.wp), y, w: L.ww, h: L.wh };
  }

  function hitWindow(px, py) {
    L = layout();
    let best = -1, bestD = 38;
    for (let i = 0; i < WINDOWS; i++) {
      const r = windowRect(S.floor, i), p = 12;
      if (px >= r.x - p && px <= r.x + r.w + p && py >= r.y - p && py <= r.y + r.h + p) return i;
      const d = Math.hypot(px - (r.x + r.w / 2), py - (r.y + r.h / 2));
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function grandmaPos() {
    L = L || layout();
    const s = L.gH;
    return { x: L.bx + L.bw * 0.7, y: L.by - s * 0.5, s };
  }

  // ---------- cached twilight sky + multi-layer skyline + street ----------
  function buildBg() {
    const key = `${Math.round(L.w)}x${Math.round(L.h)}:${stage.dpr}:${Math.round(L.groundY)}`;
    if (key === bgKey) return;
    bgKey = key;
    bg = document.createElement("canvas");
    bg.width = Math.round(L.w * stage.dpr);
    bg.height = Math.round(L.h * stage.dpr);
    const c = bg.getContext("2d");
    c.scale(stage.dpr, stage.dpr);

    // Rich twilight sky with warm horizon glow
    const sky = c.createLinearGradient(0, 0, 0, L.groundY);
    sky.addColorStop(0, "#0d1744");
    sky.addColorStop(0.42, "#242466");
    sky.addColorStop(0.76, "#5d3263");
    sky.addColorStop(1, "#a8443a");
    c.fillStyle = sky;
    c.fillRect(0, 0, L.w, L.h);

    // Subtle warm horizon haze
    const hz = c.createRadialGradient(L.w * 0.62, L.groundY, 10, L.w * 0.62, L.groundY, L.w * 0.65);
    hz.addColorStop(0, "rgba(255,146,72,0.34)");
    hz.addColorStop(0.55, "rgba(230,90,60,0.12)");
    hz.addColorStop(1, "rgba(230,90,60,0)");
    c.fillStyle = hz;
    c.fillRect(0, 0, L.w, L.groundY);

    // Glowing moon with craters
    const mx = L.w * 0.13, my = Math.max(54, L.h * 0.16), mr = clamp(Math.min(L.w, L.h) * 0.055, 16, 40);
    const mg = c.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.6);
    mg.addColorStop(0, "rgba(255,244,200,0.42)");
    mg.addColorStop(0.45, "rgba(255,232,180,0.12)");
    mg.addColorStop(1, "rgba(255,232,180,0)");
    c.fillStyle = mg;
    c.beginPath(); c.arc(mx, my, mr * 3.6, 0, Math.PI * 2); c.fill();

    const moonGrad = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    moonGrad.addColorStop(0, "#fffdf0");
    moonGrad.addColorStop(0.75, "#fceab8");
    moonGrad.addColorStop(1, "#e8cc88");
    c.fillStyle = moonGrad;
    c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(196,168,110,0.38)";
    c.beginPath(); c.arc(mx + mr * 0.28, my - mr * 0.18, mr * 0.19, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(mx - mr * 0.32, my + mr * 0.26, mr * 0.13, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(mx + mr * 0.1, my + mr * 0.38, mr * 0.09, 0, Math.PI * 2); c.fill();

    // Three skyline layers with lit apartment windows & rooftop details
    let seed = 17;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const layers = [
      { col: "#252052", win: "rgba(255,224,150,0.16)", base: 0.56, k: 0.52 },
      { col: "#1b1740", win: "rgba(255,214,125,0.24)", base: 0.68, k: 0.76 },
      { col: "#12102c", win: "rgba(255,225,135,0.34)", base: 0.8, k: 0.92 },
    ];
    layers.forEach(({ col, win, base, k }, li) => {
      let x = -12;
      while (x < L.w + 16) {
        const bw = 28 + rnd() * 64 * k;
        const bh = L.h * (0.1 + rnd() * 0.18) * k;
        const y = L.groundY - bh - L.h * (1 - base) * 0.16;
        c.fillStyle = col;
        c.fillRect(x, y, bw, L.groundY - y);
        // Subtle rooftop rim highlight
        c.fillStyle = "rgba(255,190,150,0.08)";
        c.fillRect(x, y, bw, 2);
        // Occasional spire / water tower on back layers
        if (rnd() < 0.32) {
          c.fillStyle = col;
          c.fillRect(x + bw * 0.42, y - 14, 3, 14);
          if (li > 0) {
            c.fillStyle = "rgba(255,80,80,0.55)";
            c.beginPath(); c.arc(x + bw * 0.42 + 1.5, y - 14, 2, 0, Math.PI * 2); c.fill();
          }
        }
        // Lit windows
        for (let wy = y + 8; wy < L.groundY - 10; wy += 13) {
          for (let wx = x + 6; wx < x + bw - 8; wx += 11) {
            const r = rnd();
            if (r < 0.22) {
              c.fillStyle = r < 0.05 ? "rgba(140,210,255,0.25)" : win;
              c.fillRect(wx, wy, 5, 7);
            }
          }
        }
        x += bw + 2 + rnd() * 9;
      }
    });

    // Distant warm streetlights along sidewalk
    const lampCount = Math.max(3, Math.floor(L.w / 220));
    for (let i = 0; i < lampCount; i++) {
      const lx = ((i + 0.35) / lampCount) * L.w;
      const lh = clamp(L.h * 0.085, 30, 56);
      c.strokeStyle = "#3a3854";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(lx, L.groundY);
      c.lineTo(lx, L.groundY - lh);
      c.lineTo(lx + 8, L.groundY - lh);
      c.stroke();
      const lg = c.createRadialGradient(lx + 8, L.groundY - lh + 2, 1, lx + 8, L.groundY - lh + 2, 26);
      lg.addColorStop(0, "rgba(255,235,165,0.65)");
      lg.addColorStop(1, "rgba(255,220,120,0)");
      c.fillStyle = lg;
      c.beginPath(); c.arc(lx + 8, L.groundY - lh + 2, 26, 0, Math.PI * 2); c.fill();
    }

    // Sidewalk curb + wet asphalt street
    const gr = c.createLinearGradient(0, L.groundY, 0, L.h);
    gr.addColorStop(0, "#464059");
    gr.addColorStop(0.18, "#2e2940");
    gr.addColorStop(1, "#181526");
    c.fillStyle = gr;
    c.fillRect(0, L.groundY, L.w, L.h - L.groundY);

    // Curb bevel
    c.fillStyle = "#7a728f";
    c.fillRect(0, L.groundY, L.w, 4);
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fillRect(0, L.groundY + 4, L.w, 3);

    // Dashed road stripes
    c.fillStyle = "rgba(255,228,130,0.52)";
    const sy = L.groundY + (L.h - L.groundY) * 0.56;
    for (let x = 12; x < L.w; x += 68) {
      roundRect(c, x, sy, 34, 4, 2);
      c.fill();
    }
  }

  // ---------- cached brick facade texture ----------
  function buildBricks() {
    const bw = Math.max(1, Math.round(L.bw)), bh = Math.max(1, Math.round(L.bh));
    const key = `${bw}x${bh}:${stage.low ? 1 : 0}`;
    if (key === brickKey && brickTex) return;
    brickKey = key;
    brickTex = document.createElement("canvas");
    brickTex.width = bw;
    brickTex.height = bh;
    const c = brickTex.getContext("2d");

    // Warm brick gradient with soft left/right cylindrical shading
    const body = c.createLinearGradient(0, 0, bw, 0);
    body.addColorStop(0, "#873628");
    body.addColorStop(0.15, "#a64835");
    body.addColorStop(0.52, "#b5523c");
    body.addColorStop(0.88, "#993f2e");
    body.addColorStop(1, "#722b20");
    c.fillStyle = body;
    c.fillRect(0, 0, bw, bh);

    // Staggered brick courses with slight color variation
    const rh = 10, cw = 22;
    let s = 42;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0, row = 0; y < bh; y += rh, row++) {
      const off = (row % 2) * (cw / 2);
      for (let x = -off; x < bw; x += cw) {
        const v = rnd();
        if (v < 0.25) {
          c.fillStyle = "rgba(255,190,140,0.09)";
          c.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        } else if (v > 0.78) {
          c.fillStyle = "rgba(45,12,8,0.14)";
          c.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        }
      }
      // Mortar line
      c.fillStyle = "rgba(42,14,10,0.22)";
      c.fillRect(0, y, bw, 1);
    }

    // Stone corner quoins
    const qw = clamp(bw * 0.032, 6, 14);
    for (let y = 6, i = 0; y < bh - 6; y += 16, i++) {
      const wq = i % 2 === 0 ? qw : qw * 0.65;
      c.fillStyle = "rgba(240,214,185,0.26)";
      c.fillRect(0, y, wq, 11);
      c.fillRect(bw - wq, y, wq, 11);
      c.fillStyle = "rgba(35,10,8,0.22)";
      c.fillRect(0, y + 11, wq, 2);
      c.fillRect(bw - wq, y + 11, wq, 2);
    }
  }

  // ---------- sky atmosphere (clouds, stars, shooting star) ----------
  function drawSkyMotion(dt) {
    if (!stage.low) {
      // Twinkling stars with occasional cross-glint
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 137.5) % L.w);
        const sy = ((i * 71.3) % (L.groundY * 0.52));
        const tw = 0.28 + 0.65 * Math.abs(Math.sin(S.t * (1.1 + (i % 4) * 0.35) + i * 1.7));
        const sz = i % 5 === 0 ? 2.4 : 1.5;
        g.globalAlpha = tw;
        g.fillStyle = i % 7 === 0 ? "#ffe7b0" : "#ffffff";
        g.fillRect(sx, sy, sz, sz);
        if (i % 9 === 0 && tw > 0.78) {
          g.fillRect(sx - 2, sy + 0.5, sz + 4, 1);
          g.fillRect(sx + 0.5, sy - 2, 1, sz + 4);
        }
      }
      g.globalAlpha = 1;

      // Occasional gentle shooting star
      shoot.next -= dt;
      if (!shoot.active && shoot.next <= 0) {
        shoot = {
          active: true,
          x: L.w * (0.2 + Math.random() * 0.6),
          y: L.h * (0.06 + Math.random() * 0.16),
          vx: 320 + Math.random() * 140,
          vy: 90 + Math.random() * 60,
          life: 0.55,
          next: 9 + Math.random() * 10,
        };
      }
      if (shoot.active) {
        shoot.life -= dt;
        shoot.x += shoot.vx * dt;
        shoot.y += shoot.vy * dt;
        if (shoot.life <= 0) shoot.active = false;
        else {
          g.save();
          g.globalAlpha = Math.min(1, shoot.life * 2.4);
          g.strokeStyle = "#fff6d6";
          g.lineWidth = 2;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(shoot.x, shoot.y);
          g.lineTo(shoot.x - shoot.vx * 0.08, shoot.y - shoot.vy * 0.08);
          g.stroke();
          g.restore();
        }
      }
    }

    // Drifting clouds with warm underside rim light
    for (const cl of clouds) {
      cl.x = (cl.x + cl.spd * dt) % 1.28;
      const cx = (cl.x - 0.14) * L.w;
      const cy = cl.y * L.groundY;
      g.save();
      g.fillStyle = "rgba(44,36,86,0.42)";
      g.beginPath();
      g.ellipse(cx, cy, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
      g.ellipse(cx - cl.w * 0.25, cy + 4, cl.w * 0.32, cl.h * 0.42, 0, 0, Math.PI * 2);
      g.ellipse(cx + cl.w * 0.28, cy + 3, cl.w * 0.34, cl.h * 0.44, 0, 0, Math.PI * 2);
      g.fill();
      // Warm orange fire-bounce on underside
      g.fillStyle = "rgba(255,155,95,0.12)";
      g.beginPath();
      g.ellipse(cx + 4, cy + cl.h * 0.28, cl.w * 0.42, cl.h * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  // ---------- pieces ----------
  function drawFlame(x, y, s, a = 1, seed = 0) {
    const fl = 1 + Math.sin(S.t * 13 + seed * 3.1) * 0.08 + Math.sin(S.t * 7.3 + seed) * 0.06;
    g.globalAlpha = a;
    if (ok(IMG.flames)) {
      const iw = s * 0.72 * fl, ih = s * fl * (1 + Math.sin(S.t * 9 + seed) * 0.05);
      g.drawImage(IMG.flames, x - iw / 2, y - ih, iw, ih);
    } else {
      g.fillStyle = "#ff7a1a";
      g.beginPath();
      g.ellipse(x, y - s * 0.4, s * 0.3, s * 0.5 * fl, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function glow(x, y, r, col) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, "rgba(255,120,30,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function tile(r, ch, { state = "live", pop = 0, idx = 0, hovered = false }) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    g.save();
    g.translate(cx, cy);
    let sx = 1, sy = 1;
    if (state === "live") {
      const pulse = Math.sin(S.t * 4.2 + idx * 0.9) * 0.028;
      sx = 1 + pulse + (hovered ? 0.06 : 0);
      sy = 1 + pulse + (hovered ? 0.06 : 0);
    }
    if (pop > 0) {
      // Squash-and-stretch pop on tap
      const k = Math.sin(pop * Math.PI);
      sx *= 1 + k * 0.22;
      sy *= 1 - k * 0.1 + (pop < 0.5 ? k * 0.24 : 0);
    }
    if (state === "wrong" && pop > 0) {
      g.translate(Math.sin(S.t * 78) * 6 * pop, 0);
    }
    g.scale(sx, sy);

    const w = r.w, h = r.h;

    // Soft outer glow on active live windows
    if (state === "live" && !stage.low) {
      g.fillStyle = hovered ? "rgba(255,245,150,0.34)" : "rgba(255,220,110,0.18)";
      roundRect(g, -w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 11);
      g.fill();
    }

    // Recessed window frame + shadow
    g.fillStyle = "#26161b";
    roundRect(g, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 9);
    g.fill();

    // Window pane fill
    let fill;
    if (state === "live") {
      fill = g.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#fffbe0");
      fill.addColorStop(0.55, "#ffe082");
      fill.addColorStop(1, "#ffbc42");
    } else if (state === "done") {
      fill = g.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#a8f7ba");
      fill.addColorStop(0.55, "#4cd97b");
      fill.addColorStop(1, "#259e4f");
    } else if (state === "wrong") {
      fill = g.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#ff9180");
      fill.addColorStop(1, "#e03838");
    } else if (state === "wet") {
      fill = g.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#415b80");
      fill.addColorStop(1, "#273852");
    } else {
      fill = g.createLinearGradient(0, -h / 2, 0, h / 2);
      fill.addColorStop(0, "#ffa644");
      fill.addColorStop(1, "#c83c1c");
    }
    g.fillStyle = fill;
    roundRect(g, -w / 2, -h / 2, w, h, 7);
    g.fill();

    // Glossy diagonal glass reflection
    g.save();
    roundRect(g, -w / 2, -h / 2, w, h, 7);
    g.clip();
    g.fillStyle = state === "live" || state === "done" ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.12)";
    g.beginPath();
    g.moveTo(-w / 2, -h / 2);
    g.lineTo(w * 0.15, -h / 2);
    g.lineTo(-w * 0.2, h / 2);
    g.lineTo(-w / 2, h / 2);
    g.closePath();
    g.fill();
    // Subtle top bevel highlight
    g.fillStyle = "rgba(255,255,255,0.3)";
    g.fillRect(-w / 2, -h / 2, w, 2.5);
    g.restore();

    // Window cross-bar & stone sill
    g.fillStyle = "rgba(30,12,12,0.16)";
    g.fillRect(-w / 2, h * 0.08, w, 2);
    g.fillStyle = "#f2e1cc";
    roundRect(g, -w / 2 - 4, h / 2 - 2, w + 8, 5.5, 2.5);
    g.fill();
    g.fillStyle = "rgba(40,14,10,0.3)";
    g.fillRect(-w / 2 - 3, h / 2 + 3.5, w + 6, 2);

    // Crisp letter glyph
    if (ch) {
      const fs = Math.min(w * 0.72, h * 0.68);
      g.font = `700 ${fs}px ${FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = Math.max(3, fs * 0.11);
      g.strokeStyle = state === "live" ? "#ffffff" : state === "done" ? "rgba(255,255,255,0.85)" : "rgba(0,0,0,0.25)";
      if (state === "live" || state === "done" || state === "wrong") g.strokeText(ch, 0, 2);
      g.fillStyle =
        state === "live" ? "#4e1d0a" :
        state === "done" ? "#0d4a22" :
        state === "wrong" ? "#5c0909" :
        "rgba(255,235,205,0.48)";
      g.fillText(ch, 0, 2);
    }

    // Little sparkle dot on solved window
    if (state === "done") {
      g.fillStyle = "#fff9c4";
      g.beginPath();
      g.arc(w * 0.32, -h * 0.3, Math.max(2, w * 0.06), 0, Math.PI * 2);
      g.fill();
    }

    g.restore();
  }

  function drawBuilding(dropY) {
    buildBricks();
    g.save();
    g.translate(0, dropY);
    const { bx, by, bw, bh } = L;

    // Ground contact shadow
    g.fillStyle = "rgba(8,5,18,0.45)";
    g.beginPath();
    g.ellipse(bx + bw / 2, L.groundY + 4, bw * 0.56, 9, 0, 0, Math.PI * 2);
    g.fill();

    // Cached brick facade
    g.drawImage(brickTex, bx, by, bw, bh);

    // Warm firelight flicker across upper facade
    const flicker = 0.08 + Math.sin(S.t * 11) * 0.03 + S.engulf * 0.14;
    const warmWash = g.createLinearGradient(0, by, 0, by + bh);
    warmWash.addColorStop(0, `rgba(255,150,55,${flicker})`);
    warmWash.addColorStop(0.5, "rgba(255,90,20,0.03)");
    warmWash.addColorStop(1, "rgba(18,10,25,0.22)");
    g.fillStyle = warmWash;
    g.fillRect(bx, by, bw, bh);

    // Soot gradient deepens as fire grows
    const soot = g.createLinearGradient(0, by, 0, by + bh);
    soot.addColorStop(0, `rgba(22,8,10,${0.22 + S.engulf * 0.34})`);
    soot.addColorStop(1, "rgba(22,8,10,0)");
    g.fillStyle = soot;
    g.fillRect(bx, by, bw, bh);

    // Roof cornice, parapet railing, and chimney
    g.fillStyle = "#5c2924";
    g.fillRect(bx + bw * 0.08, by - 26, bw * 0.15, 18);
    g.fillStyle = "#7a3931";
    g.fillRect(bx + bw * 0.07, by - 29, bw * 0.17, 5);
    // Decorative roof ledge
    g.fillStyle = "#3f1c1b";
    roundRect(g, bx - 9, by - 9, bw + 18, 13, 4);
    g.fill();
    g.fillStyle = "#6c312b";
    g.fillRect(bx - 7, by - 8, bw + 14, 3);

    // Lobby trim + arched doorway + striped awning
    const ly = L.groundY - L.lobby;
    g.fillStyle = "#572622";
    g.fillRect(bx, ly, bw, 4);
    const dw = clamp(bw * 0.14, 24, 56), dx = bx + (bw - dw) / 2;
    g.fillStyle = "#261317";
    roundRect(g, dx, ly + 5, dw, L.lobby - 5, 6);
    g.fill();
    // Warm lobby light inside door
    g.fillStyle = "rgba(255,214,120,0.35)";
    roundRect(g, dx + 4, ly + 9, dw - 8, L.lobby - 11, 4);
    g.fill();
    // Mini awning above door
    g.fillStyle = "#d94336";
    roundRect(g, dx - 6, ly + 1, dw + 12, 7, 3);
    g.fill();

    // Floors & Windows
    for (let f = 0; f < L.floors; f++) {
      // Subtle floor divider band
      if (f > 0) {
        g.fillStyle = "rgba(255,220,180,0.12)";
        g.fillRect(bx + 2, floorTop(f) + L.floorH - 2, bw - 4, 2);
      }
      const row = S.rows[f] || [];
      for (let i = 0; i < WINDOWS; i++) {
        const r = windowRect(f, i);
        let st = "above";
        if (S.phase === "lose" || f > S.floor) st = "above";
        else if (f < S.floor) st = S.wet[f] === i ? "done" : "wet";
        else if (f === S.floor) {
          if (S.phase === "play" || S.phase === "intro") st = S.popSlot === i && S.popT > 0 && !S.popOk ? "wrong" : "live";
          else st = "above";
          if (S.climbing && S.wet[f] === i) st = "done";
        }
        if (S.phase === "win" || S.phase === "fly" || S.phase === "wait" || S.phase === "results") {
          st = f < S.floor ? (S.wet[f] === i ? "done" : "wet") : st;
        }
        const showCh = st === "live" || st === "done" || st === "wrong" || (st === "above" && f === S.floor + 1 && S.phase === "play");
        tile(r, showCh ? row[i] : "", {
          state: st,
          pop: S.popSlot === i && f === S.floor ? S.popT : 0,
          idx: i + f * 5,
          hovered: f === S.floor && S.hoverSlot === i && S.phase === "play" && !S.climbing,
        });
      }

      // Active floor glowing beacon frame
      if (f === S.floor && S.phase === "play") {
        const a = 0.62 + Math.sin(S.t * 6.5) * 0.28;
        const isStreak = S.streak >= 3;
        g.save();
        g.strokeStyle = isStreak ? `rgba(120,245,255,${a})` : `rgba(255,236,120,${a})`;
        g.lineWidth = isStreak ? 4 : 3;
        roundRect(g, bx - 5, floorTop(f) + 2, bw + 10, L.floorH - 4, 11);
        g.stroke();
        g.restore();
      }
    }

    // Flames on burning floors
    const low = stage.low;
    for (let f = Math.max(0, S.floor); f < L.floors + 1; f++) {
      if (S.phase === "results") break;
      // Subtle floor ramp: higher floors burn slightly livelier
      const ramp = 1 + (f / Math.max(1, L.floors)) * 0.16;
      const heatHere =
        f === S.floor && S.phase === "play"
          ? (0.5 + (1 - S.timerMs / Math.max(1, S.timerMax)) * 0.72 + (S.engulf - 0.12) * 0.6) * ramp
          : 0.6 * ramp;
      const yb = f >= L.floors ? by + 2 : floorTop(f) + L.floorH * 0.18;
      const count = low ? 2 : f >= L.floors ? 4 : 3;
      for (let k = 0; k < count; k++) {
        const fx_ = bx + bw * ((k + 0.5) / count) + Math.sin(f * 3 + k) * bw * 0.08;
        const s = L.floorH * (0.55 + 0.24 * Math.sin(f + k * 2)) * heatHere;
        if (!low) {
          g.globalCompositeOperation = "lighter";
          glow(fx_, yb - s * 0.3, s * 0.95, "rgba(255,140,40,0.34)");
          g.globalCompositeOperation = "source-over";
        }
        drawFlame(fx_, yb + s * 0.15, s, 0.94, f * 5 + k);
      }
    }
    g.restore();
  }

  function ladderGeom() {
    const baseX = L.truckX + L.truckW * 0.55, baseY = L.truckY + L.truckH * 0.12;
    const fTop = S.floor + (S.climbing ? ease.inOut(S.ladderT) : 0);
    const topF = Math.min(L.floors - 0.0001, fTop);
    const topY = lerp(floorMidY(Math.floor(topF)), floorMidY(Math.floor(topF) + 1), topF - Math.floor(topF)) + L.floorH * 0.35;
    return { baseX, baseY, topX: L.bx - 4, topY };
  }

  function drawLadder(lg) {
    const { baseX, baseY, topX, topY } = lg;
    const dx = topX - baseX, dy = topY - baseY, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    g.save();
    g.translate(baseX, baseY);
    g.rotate(ang);
    const wid = clamp(L.truckW * 0.095, 10, 22);
    // Soft shadow behind ladder
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.fillRect(2, -wid / 2 + 3, len, 3.5);
    g.fillRect(2, wid / 2, len, 3.5);
    // Rungs
    g.fillStyle = "#a8b3c7";
    for (let x = 8; x < len; x += 12) {
      g.fillRect(x, -wid / 2 + 2, 3, wid - 4);
      g.fillStyle = "#e6ecf7";
      g.fillRect(x, -wid / 2 + 2, 1.2, wid - 4);
      g.fillStyle = "#a8b3c7";
    }
    // Side rails with metallic sheen
    g.fillStyle = "#dfe6f2";
    g.fillRect(0, -wid / 2, len, 3.5);
    g.fillRect(0, wid / 2 - 3.5, len, 3.5);
    g.fillStyle = "#8a96ad";
    g.fillRect(0, -wid / 2 + 2.5, len, 1.2);
    g.fillRect(0, wid / 2 - 1.2, len, 1.2);
    // Pivot mount
    g.fillStyle = "#5c667a";
    g.beginPath(); g.arc(0, 0, wid * 0.42, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#d0d8e6";
    g.beginPath(); g.arc(0, 0, wid * 0.18, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function pointOnLadder(lg, y) {
    const t = clamp((y - lg.baseY) / (lg.topY - lg.baseY || 1), 0, 1);
    return { x: lerp(lg.baseX, lg.topX, t), y: lerp(lg.baseY, lg.topY, t) };
  }

  function drawTruck() {
    const { truckX: x, truckY: y, truckW: w, truckH: h } = L;
    const driving = S.phase === "truck" && S.truckT < 2.2;
    const idleBounce = driving ? Math.sin(S.t * 32) * 1.6 : Math.sin(S.t * 9) * 0.6;

    // Ground shadow under truck
    g.fillStyle = "rgba(8,5,18,0.48)";
    g.beginPath();
    g.ellipse(x + w * 0.5, L.groundY + 3, w * 0.48, 7, 0, 0, Math.PI * 2);
    g.fill();

    if (ok(IMG.truck)) g.drawImage(IMG.truck, x, y + idleBounce, w, h);
    else { g.fillStyle = "#d32020"; roundRect(g, x, y + idleBounce, w, h, 8); g.fill(); }

    // Headlight beam when arriving
    if (!stage.low) {
      const hx = x + w * 0.96, hy = y + h * 0.62 + idleBounce;
      const beam = g.createLinearGradient(hx, hy, hx + w * 0.7, hy);
      beam.addColorStop(0, "rgba(255,244,180,0.38)");
      beam.addColorStop(1, "rgba(255,244,180,0)");
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(hx, hy - 5);
      g.lineTo(hx + w * 0.7, hy - 22);
      g.lineTo(hx + w * 0.7, hy + 18);
      g.lineTo(hx, hy + 6);
      g.closePath();
      g.fill();
    }

    // Emergency siren light bar + wet-street reflection
    const on = Math.floor(S.t * 7) % 2;
    const lx = x + w * 0.83, ly = y + h * 0.08 + idleBounce;
    if (!stage.low) {
      g.globalCompositeOperation = "lighter";
      glow(lx, ly, h * 1.05, on ? "rgba(255,45,45,0.65)" : "rgba(60,145,255,0.65)");
      // Wet asphalt reflection
      glow(lx + 10, L.groundY + 14, h * 0.85, on ? "rgba(255,45,45,0.2)" : "rgba(60,145,255,0.2)");
      g.globalCompositeOperation = "source-over";
    }
  }

  function drawFirefighter(lg) {
    if (S.phase === "win" || S.phase === "fly" || S.phase === "wait" || S.phase === "results") return;
    const f = S.floor + (S.climbing && S.ladderT >= 1 ? ease.inOut(S.climbT) : 0);
    const fy = lerp(floorMidY(Math.floor(f)), floorMidY(Math.floor(f) + 1), f - Math.floor(f)) + L.floorH * 0.55;
    const p = S.phase === "truck" || S.phase === "tap"
      ? { x: L.truckX + L.truckW * 0.3, y: L.truckY + L.truckH * 0.2 }
      : pointOnLadder(lg, fy);
    const hgt = clamp(L.floorH * 1.06, 44, 112), wid = hgt * (147 / 384);
    const bob = S.climbing ? Math.sin(S.t * 20) * 2.5 : Math.sin(S.t * 3.4) * 1.6;
    const lean = S.sprayT > 0 ? -0.08 : S.climbing ? Math.sin(S.t * 10) * 0.05 : 0;

    g.save();
    g.translate(p.x, p.y + bob);
    g.rotate(lean);
    // Subtle squash on climb step
    const sq = S.climbing ? 1 + Math.sin(S.t * 20) * 0.04 : 1;
    g.scale(1 / sq, sq);
    if (ok(IMG.fireman)) g.drawImage(IMG.fireman, -wid * 0.6, -hgt, wid, hgt);
    g.restore();

    S._nozzle = { x: p.x + wid * 0.35, y: p.y - hgt * 0.55 + bob };
  }

  function drawSpray() {
    if (S.sprayT <= 0 || !S.sprayTo || !S._nozzle) return;
    const a = S._nozzle, b = S.sprayTo, k = S.sprayT / 0.55;
    const cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - 44;
    const turbo = S.streak >= 3;

    g.save();
    g.globalAlpha = Math.min(1, k * 2.1);
    g.lineCap = "round";
    // Outer mist halo
    g.strokeStyle = turbo ? "rgba(110,245,255,0.48)" : "rgba(120,205,255,0.45)";
    g.lineWidth = turbo ? 18 : 14;
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(cx, cy, b.x, b.y); g.stroke();
    // Pressurized core
    g.strokeStyle = turbo ? "rgba(235,255,255,0.95)" : "rgba(220,246,255,0.88)";
    g.lineWidth = turbo ? 7 : 5;
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(cx, cy, b.x, b.y); g.stroke();
    // Animated foam streaks
    g.strokeStyle = "#ffffff";
    g.lineWidth = 3;
    g.setLineDash([14, 12]);
    g.lineDashOffset = -S.t * 280;
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(cx, cy, b.x, b.y); g.stroke();
    g.restore();

    // Splash spray & steam puffs at target window
    if (Math.random() < 0.7) {
      fx.burst(b.x, b.y, {
        n: turbo ? 5 : 3,
        color: turbo ? ["#ffffff", "#8ef7ff", "#ffe97a"] : ["#e6f7ff", "#9fd8ff"],
        speed: 190,
        size: 4.5,
        life: 0.48,
        grav: 480,
      });
    }
    if (!stage.low && Math.random() < 0.45) {
      steam.push({
        x: b.x + (Math.random() - 0.5) * 16,
        y: b.y,
        r: 9 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 25,
        life: 1.0,
        max: 1.0,
      });
    }
  }

  function drawGrandma() {
    const gp = grandmaPos();
    if ((S.phase === "lose" || S.phase === "over") && S.loseKind === "tries") return drawGrandmaLost(gp);
    if (S.phase === "win" || S.phase === "wait" || S.phase === "fly" || S.phase === "results") return drawRescue(gp);
    if (S.phase === "lose" && S.loseStage !== "fire") return;

    const h = gp.s * 1.05, w = h * (228 / 384);
    const urgent = S.phase === "play" && S.timerMs / Math.max(1, S.timerMax) < 0.3;
    const wob = Math.sin(S.t * (urgent ? 11 : 5)) * (urgent ? 0.11 : 0.065);
    const hop = urgent ? Math.abs(Math.sin(S.t * 9)) * 5 : Math.abs(Math.sin(S.t * 3.5)) * 2;

    g.save();
    g.translate(gp.x, L.by - 4 - hop);
    g.rotate(wob);
    if (ok(IMG.grandma)) g.drawImage(IMG.grandma, -w / 2, -h, w, h);
    g.restore();

    if (S.phase === "play" || S.phase === "intro" || S.phase === "truck") {
      const msg =
        S.phase === "intro" ? "Listen!" :
        urgent ? "HURRY!" :
        S.floor === S.floors - 1 && S.floors > 1 ? "Almost!" :
        "HELP!";
      bubble(gp.x - w * 0.55, L.by - h - 10 - hop, msg, urgent);
    }
  }

  function drawRescue(gp) {
    const t = S.phase === "win" ? ease.inOut(clamp(S.winT / 1.5, 0, 1)) : 1;
    const startY = L.by - 4, endY = L.groundY - 2;
    const y = lerp(startY, endY, t), x = lerp(gp.x, L.bx - L.truckW * 0.25, t);
    const h = clamp(L.h * 0.22, 84, 210), w = h * (235 / 420);
    const bounce = S.phase === "win" && t >= 1 ? Math.abs(Math.sin(S.t * 7)) * 5 : 0;

    if (S.phase !== "fly" || S.grandmaFly <= 0) {
      if (ok(IMG.hug)) g.drawImage(IMG.hug, x - w / 2, y - h - bounce, w, h);
      if (S.phase === "win" && S.winT > 0.25) bubble(x + w * 0.22, y - h - 8 - bounce, "Thank you!", false, true);
    }
  }

  function bubble(x, y, text, urgent = false, happy = false) {
    g.font = `700 ${clamp(L.h * 0.025, 12, 19)}px ${FONT}`;
    const tw = g.measureText(text).width + 20, th = clamp(L.h * 0.042, 22, 34);
    const bx = clamp(x - tw / 2, 6, L.w - tw - 6), by = Math.max(L.top - 12, y - th);
    // Soft shadow
    g.fillStyle = "rgba(10,5,20,0.28)";
    roundRect(g, bx, by + 3, tw, th, th / 2);
    g.fill();
    // Pill fill
    g.fillStyle = urgent ? "#fff0d6" : happy ? "#e6ffef" : "#ffffff";
    roundRect(g, bx, by, tw, th, th / 2);
    g.fill();
    // Tail
    g.beginPath();
    g.moveTo(bx + tw * 0.58, by + th - 1);
    g.lineTo(bx + tw * 0.72, by + th + 9);
    g.lineTo(bx + tw * 0.8, by + th - 1);
    g.fill();
    // Outline
    g.strokeStyle = urgent ? "#ff5238" : happy ? "#2eb85c" : "rgba(40,20,30,0.18)";
    g.lineWidth = urgent ? 2.5 : 1.5;
    roundRect(g, bx, by, tw, th, th / 2);
    g.stroke();

    g.fillStyle = urgent ? "#d62818" : happy ? "#197a3b" : "#b8321a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, bx + tw / 2, by + th / 2 + 1);
  }

  function drawHelo() {
    if (S.phase !== "fly") return;
    const w = clamp(L.w * 0.3, 150, 340), h = w * (160 / 360), y = L.top + 8 + Math.sin(S.t * 3.5) * 6;
    if (ok(IMG.helicopter)) g.drawImage(IMG.helicopter, S.heloX - w / 2, y, w, h);
    // Rotor blur shimmer
    g.strokeStyle = "rgba(255,255,255,0.45)";
    g.lineWidth = 3;
    const rLen = w * (0.35 + Math.abs(Math.sin(S.t * 45)) * 0.2);
    g.beginPath();
    g.moveTo(S.heloX - rLen, y + 6);
    g.lineTo(S.heloX + rLen, y + 6);
    g.stroke();

    if (S.grandmaFly > 0) {
      const gh = h * 1.1, gw = gh * (235 / 420);
      g.strokeStyle = "#e6ebf5";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(S.heloX, y + h * 0.8);
      g.lineTo(S.heloX, y + h * 1.3);
      g.stroke();
      if (ok(IMG.hug)) g.drawImage(IMG.hug, S.heloX - gw / 2, y + h * 1.25, gw, gh);
    }
  }

  function drawSmoke(dt) {
    if (!stage.low && S.phase !== "results" && Math.random() < dt * 6) {
      smoke.push({
        x: L.bx + Math.random() * L.bw,
        y: L.by - 10,
        r: 14 + Math.random() * 18,
        vx: 10 + Math.random() * 14,
        vy: -24 - Math.random() * 20,
        life: 3.8,
        max: 3.8,
        col: "44,32,54",
      });
    }
    if (S.phase === "play" || S.phase === "lose") {
      const rate = stage.low ? 4 : 13 + S.floor * 2;
      if (Math.random() < dt * rate) {
        embers.push({
          x: L.bx + Math.random() * L.bw,
          y: L.by + Math.random() * L.bh * 0.65,
          vx: (Math.random() - 0.5) * 34,
          vy: -65 - Math.random() * 65,
          life: 1.6,
          sz: 2 + Math.random() * 2,
          col: Math.random() < 0.35 ? "#fff08a" : "#ff9b38",
        });
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.life -= dt;
      if (p.life <= 0) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 14;
      g.fillStyle = `rgba(${p.col},${0.32 * (p.life / p.max)})`;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const p = steam[i];
      p.life -= dt;
      if (p.life <= 0) { steam.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 16;
      g.fillStyle = `rgba(235,248,255,${0.42 * (p.life / p.max)})`;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.life -= dt;
      if (e.life <= 0) { embers.splice(i, 1); continue; }
      e.x += (e.vx + Math.sin(S.t * 4.5 + i) * 22) * dt;
      e.y += e.vy * dt;
      g.globalAlpha = Math.min(1, e.life);
      g.fillStyle = e.col;
      g.fillRect(e.x, e.y, e.sz, e.sz);
    }
    g.globalAlpha = 1;
    if (smoke.length > 80) smoke.splice(0, smoke.length - 80);
    if (steam.length > 40) steam.splice(0, steam.length - 40);
  }

  // ---------- HUD on canvas (heat bar + spelled tiles + bottom banner) ----------
  function drawHeat() {
    if (!(S.phase === "play" || S.phase === "intro")) return;
    const pct = S.phase === "play" ? clamp(S.timerMs / S.timerMax, 0, 1) : 1;
    const bw = Math.min(L.w * 0.62, 420), bx = (L.w - bw) / 2;
    const bh = L.compactH ? 15 : 19;
    const by = L.top - (L.compactH ? 42 : L.h < 560 ? 52 : 62);

    // Track with rim
    g.fillStyle = "rgba(10,12,32,0.75)";
    roundRect(g, bx - 3, by - 3, bw + 6, bh + 6, 12);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 1.5;
    roundRect(g, bx - 3, by - 3, bw + 6, bh + 6, 12);
    g.stroke();

    // Colored fill gradient
    const fillW = Math.max(bh, bw * pct);
    const barGrad = g.createLinearGradient(bx, by, bx, by + bh);
    if (pct > 0.55) { barGrad.addColorStop(0, "#5cf09a"); barGrad.addColorStop(1, "#25b862"); }
    else if (pct > 0.28) { barGrad.addColorStop(0, "#ffd452"); barGrad.addColorStop(1, "#f08c18"); }
    else { barGrad.addColorStop(0, "#ff7866"); barGrad.addColorStop(1, "#e02424"); }

    const pulse = pct < 0.3 ? 0.78 + Math.sin(S.t * 18) * 0.22 : 1;
    g.globalAlpha = pulse;
    g.fillStyle = barGrad;
    roundRect(g, bx, by, fillW, bh, bh / 2);
    g.fill();
    // Glossy top strip
    g.fillStyle = "rgba(255,255,255,0.32)";
    roundRect(g, bx + 3, by + 2, Math.max(8, fillW - 6), bh * 0.36, bh * 0.2);
    g.fill();
    g.globalAlpha = 1;

    g.font = `700 ${L.compactH ? 11 : 13}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    g.fillText(S.phase === "play" ? `🔥 ${Math.ceil(S.timerMs / 1000)}s` : "🔥", L.w / 2, by + bh / 2 + 1);

    // Spelled-so-far letter slots
    const word = S.word.toUpperCase(), n = word.length;
    const maxSz = L.compactH ? 24 : 34;
    const sz = clamp(Math.min((L.w * 0.82) / n - 6, maxSz), 16, maxSz);
    const gap = L.compactH ? 4 : 6;
    const tot = n * (sz + gap) - gap;
    let x = (L.w - tot) / 2;
    const y = by + bh + (L.compactH ? 5 : 8);

    for (let i = 0; i < n; i++) {
      const done = i < S.floor;
      const cur = i === S.floor;
      g.fillStyle = done ? "#34c769" : cur ? "#ffe87a" : "rgba(255,255,255,0.18)";
      roundRect(g, x, y, sz, sz, 7);
      g.fill();
      if (cur && S.phase === "play") {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2;
        roundRect(g, x, y, sz, sz, 7);
        g.stroke();
      }
      if (done) {
        g.fillStyle = "#ffffff";
        g.font = `700 ${sz * 0.68}px ${FONT}`;
        g.fillText(word[i], x + sz / 2, y + sz / 2 + 1);
      } else if (cur) {
        g.fillStyle = "#6e3800";
        g.font = `700 ${sz * 0.56}px ${FONT}`;
        g.fillText("?", x + sz / 2, y + sz / 2 + 1);
      }
      x += sz + gap;
    }
  }

  function drawBanner() {
    let line = "";
    if (S.phase === "intro") line = "🔊 LISTEN…";
    else if (S.phase === "play") line = S.floor === S.floors - 1 && S.floors > 1 ? `⭐ TOP FLOOR! (${S.floor + 1}/${S.floors})` : `FLOOR ${S.floor + 1} OF ${S.floors}`;
    else if (S.phase === "truck") line = "🚒 ON THE WAY!";
    if (!line) return;
    const size = clamp(L.h * (L.compactH ? 0.045 : 0.038), 16, 32);
    const y = L.h - (L.h - L.groundY) / 2;
    g.font = `700 ${size}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = size * 0.22;
    g.strokeStyle = "#160d24";
    g.strokeText(line, L.w / 2, y);
    g.fillStyle = S.phase === "intro" ? `rgba(255,243,106,${0.75 + Math.sin(S.t * 6) * 0.25})` : "#fff36a";
    g.fillText(line, L.w / 2, y);
  }

  // ---- 2-tries loss: pseudo-3D crumble + dust ----
  const chunks = [], dust = [];
  function crumble() {
    chunks.length = 0; dust.length = 0;
    const { bx, by, bw, bh } = L, cols = 5, rows = 8, cw = bw / cols, ch = bh / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        chunks.push({
          x: bx + c * cw + cw / 2, y: by + r * ch + ch / 2, w: cw * 0.96, h: ch * 0.96,
          vx: -(c - (cols - 1) / 2) * 18 + (Math.random() - 0.5) * 30,
          vy: -40 - Math.random() * 60, rot: 0, vr: (Math.random() - 0.5) * 5,
          z: 0, vz: (Math.random() - 0.5) * 0.7, tilt: 0, vt: (Math.random() - 0.5) * 6,
          delay: (rows - 1 - r) * 0.035 + Math.random() * 0.12,
          col: Math.random() < 0.3 ? "#6e2a1f" : "#a44a35", win: Math.random() < 0.25,
        });
      }
    }
  }

  function drawCrumble(dt) {
    const t = S.crumbleT, ground = L.groundY;
    if (t < 2.4 && dust.length < (stage.low ? 30 : 70)) {
      for (let i = 0; i < 3; i++) {
        dust.push({ x: L.bx + Math.random() * L.bw, y: ground - Math.random() * 20, r: 20 + Math.random() * 30, vx: (Math.random() - 0.5) * 220, vy: -30 - Math.random() * 60, life: 2.4, max: 2.4 });
      }
    }
    for (const c of chunks) {
      if (t < c.delay || t > 2.6) { drawChunk(c, 0); continue; }
      c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      c.z = clamp(c.z + c.vz * dt, -0.4, 0.5); c.tilt += c.vt * dt;
      if (c.y + c.h / 2 > ground) { c.y = ground - c.h / 2; c.vy *= -0.25; c.vx *= 0.6; c.vr *= 0.5; c.vt *= 0.5; }
      drawChunk(c, 1);
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i]; p.life -= dt; if (p.life <= 0) { dust.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.r += 40 * dt;
      g.fillStyle = `rgba(195,180,165,${0.55 * p.life / p.max})`;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    if (t > 0.2 && t < 2.6) {
      const s = clamp(L.w * 0.07, 26, 56), k = ease.outBack(clamp((t - 0.2) / 0.4, 0, 1));
      g.save(); g.translate(L.w / 2, L.h * 0.28); g.scale(k, k);
      g.font = `700 ${s}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 8; g.strokeStyle = "#3a0700"; g.strokeText("CRASH!", 0, 0);
      g.fillStyle = "#ffd43b"; g.fillText("CRASH!", 0, 0); g.restore();
    }
  }

  function drawChunk(c, live) {
    const sc = 1 + c.z * 0.35, sq = Math.max(0.15, Math.abs(Math.cos(c.tilt)));
    g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.scale(sc, sc * sq);
    const d = 6 * sc; g.fillStyle = "#4a1a12"; g.fillRect(-c.w / 2 + d, -c.h / 2 + d, c.w, c.h);
    g.fillStyle = c.col; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    if (c.win) { g.fillStyle = live ? "#ff9a3c" : "#ffcf6a"; g.fillRect(-c.w * 0.25, -c.h * 0.3, c.w * 0.5, c.h * 0.6); }
    g.strokeStyle = "rgba(40,10,5,0.35)"; g.lineWidth = 1.5; g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
    g.restore();
  }

  function drawGrandmaLost(gp) {
    const t = S.crumbleT; if (t > 2.8) return;
    const h = gp.s * 1.05, w = h * (228 / 384), up = t * 60;
    g.save(); g.globalAlpha = clamp(1 - t / 2.8, 0, 1) * 0.85; g.translate(gp.x, L.by - 4 - up);
    if (ok(IMG.grandma)) g.drawImage(IMG.grandma, -w / 2, -h, w, h);
    g.font = `${h * 0.35}px ${FONT}`; g.textAlign = "center"; g.fillText("💨", w * 0.4, -h * 0.2); g.restore();
  }

  function drawLose() {
    if (S.phase !== "lose" || S.loseKind === "tries") return;
    if (S.loseStage === "fire" || S.loseStage === "collapse") {
      const k = S.loseStage === "fire" ? clamp(S.loseT / 1.2, 0, 1) : 1;
      g.fillStyle = `rgba(90,10,0,${0.55 * k})`; g.fillRect(0, 0, L.w, L.h);
      const cnt = stage.low ? 7 : 14;
      for (let i = 0; i < cnt; i++) {
        const x = ((i + 0.5) / cnt) * L.w + Math.sin(S.t * 2 + i) * 20;
        const s = L.h * (0.25 + 0.2 * Math.sin(i * 1.7 + S.t * 3)) * k;
        drawFlame(x, L.h + 10, s, 0.9, i);
      }
      g.font = `700 ${clamp(L.w * 0.07, 24, 54)}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 8; g.strokeStyle = "#3a0700"; g.strokeText("THE FIRE SPREAD!", L.w / 2, L.h * 0.4);
      g.fillStyle = "#ffd43b"; g.fillText("THE FIRE SPREAD!", L.w / 2, L.h * 0.4);
      if (Math.random() < 0.5) fx.burst(Math.random() * L.w, L.h, { n: 3, color: ["#ffb347", "#ff6a1a"], speed: 300, size: 4, life: 1, grav: -100 });
      return;
    }
    // Calm spelling replay
    const sky = g.createLinearGradient(0, 0, 0, L.h);
    sky.addColorStop(0, "rgba(14,24,68,0.95)");
    sky.addColorStop(1, "rgba(56,30,96,0.95)");
    g.fillStyle = sky; g.fillRect(0, 0, L.w, L.h);
    const word = S.word.toUpperCase(), n = word.length;
    const sz = clamp(Math.min((L.w * 0.86) / n - 10, L.h * 0.16), 34, 110), tot = n * (sz + 10) - 10;
    let x = (L.w - tot) / 2; const y = L.h * 0.28;
    g.font = `700 ${clamp(L.h * 0.036, 17, 30)}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#d4e6ff";
    g.fillText("Here is the spelling:", L.w / 2, y - sz * 0.52);
    for (let i = 0; i < n; i++) {
      const shown = i <= S.slamI || S.narrDone;
      g.save(); g.translate(x + sz / 2, y + sz / 2 + 10);
      if (i === S.slamI && !S.narrDone) {
        const k = clamp(S.slamT / 0.25, 0, 1);
        const sc = lerp(1.75, 1, ease.outBack(k));
        g.scale(sc, sc);
      }
      g.fillStyle = shown ? "#ffe27a" : "rgba(255,255,255,0.12)";
      roundRect(g, -sz / 2, -sz / 2, sz, sz, sz * 0.18); g.fill();
      if (shown) {
        g.strokeStyle = "#ffffff"; g.lineWidth = 2.5;
        roundRect(g, -sz / 2, -sz / 2, sz, sz, sz * 0.18); g.stroke();
        g.fillStyle = "#5a2410"; g.font = `700 ${sz * 0.7}px ${FONT}`; g.fillText(word[i], 0, 3);
      }
      g.restore();
      x += sz + 10;
    }
  }

  // ---------- frame ----------
  function draw(dt) {
    L = layout();
    buildBg();
    g.clearRect(0, 0, L.w, L.h);
    g.drawImage(bg, 0, 0, L.w, L.h);
    drawSkyMotion(dt);

    if (!stage.low) {
      // Dynamic fire glow behind tower + warm reflection on street
      g.globalCompositeOperation = "lighter";
      glow(L.bx + L.bw / 2, L.by + L.bh * 0.3, Math.max(L.bw, L.bh) * 0.85, `rgba(255,105,30,${0.2 + S.engulf * 0.14})`);
      glow(L.bx + L.bw / 2, L.groundY + 12, L.bw * 0.6, `rgba(255,110,35,${0.12 + S.engulf * 0.08})`);
      g.globalCompositeOperation = "source-over";
    }

    g.save();
    fx.applyShake(g);
    const drop = S.phase === "lose" && S.loseStage === "collapse" ? ease.inOut(clamp(S.collapseT / 1.7, 0, 1)) * L.bh * 0.7 : 0;
    const clearLose = S.phase === "lose" && S.loseStage === "heaven";
    const crumbling = (S.phase === "lose" || S.phase === "over") && S.loseKind === "tries";

    if (crumbling) {
      drawCrumble(dt);
      drawSmoke(dt);
      drawTruck();
      drawFirefighter(ladderGeom());
      drawGrandma();
    } else if (!clearLose) {
      drawBuilding(drop);
      drawSmoke(dt);
      const lg = ladderGeom();
      if (S.phase !== "truck" && S.phase !== "tap" && S.phase !== "lose") drawLadder(lg);
      drawTruck();
      drawFirefighter(lg);
      drawSpray();
      drawGrandma();
      drawHelo();
    }
    fx.draw(g);
    g.restore();

    drawLose();
    drawHeat();
    drawBanner();
    fx.drawFlash(g, L.w, L.h);
  }

  return {
    draw,
    windowRect,
    hitWindow,
    grandmaPos,
    newWord() { smoke.length = 0; steam.length = 0; chunks.length = 0; dust.length = 0; },
    crumble,
  };
}
