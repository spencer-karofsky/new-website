// Every surface with a picture on it is drawn here, on a canvas. The scene samples
// these same canvases for point colors, so the lidar cloud matches the color render.

type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d")!;
  draw(c, w, h);
  return el;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let v = s;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

const HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", "Chalkboard SE", cursive';

// ---------------------------------------------------------------- room

export const quilt = () =>
  canvas(1024, 1024, (c, w, h) => {
    const RED = "#c92a37";
    const NAVY = "#3d4472";
    c.fillStyle = "#e9e1cf";
    c.fillRect(0, 0, w, h);
    const m = 46;
    const n = 4;
    const s = (w - 2 * m) / n;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const x = m + i * s;
        const y = m + j * s;
        const cx = x + s / 2;
        const cy = y + s / 2;
        const pts = [
          [x, y],
          [cx, y],
          [x + s, y],
          [x + s, cy],
          [x + s, y + s],
          [cx, y + s],
          [x, y + s],
          [x, cy],
        ];
        for (let k = 0; k < 8; k += 1) {
          const a = pts[k];
          const b = pts[(k + 1) % 8];
          c.fillStyle = (k + i + j) % 2 ? RED : NAVY;
          c.beginPath();
          c.moveTo(cx, cy);
          c.lineTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
          c.closePath();
          c.fill();
        }
      }
    }
    // hand quilting stitches
    const r = rng(4);
    c.strokeStyle = "rgba(240,230,215,0.28)";
    c.lineWidth = 1.2;
    c.setLineDash([5, 6]);
    for (let k = 0; k < 70; k += 1) {
      const y = m + r() * (h - 2 * m);
      c.beginPath();
      c.moveTo(m, y);
      c.lineTo(w - m, y + (r() - 0.5) * 30);
      c.stroke();
    }
    c.setLineDash([]);
    grain(c, w, h, 0.05, 9);
  });

export const carpet = () =>
  canvas(256, 256, (c, w, h) => {
    c.fillStyle = "#7b7363";
    c.fillRect(0, 0, w, h);
    grain(c, w, h, 0.12, 3);
  });

export const painting = () =>
  canvas(512, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, "#1f5f8a");
    sky.addColorStop(0.5, "#64b6a6");
    sky.addColorStop(1, "#f3d9a4");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const r = rng(11);
    const cols = ["#e0442c", "#f0703a", "#c8352b", "#f59b4c", "#e85d75", "#f7c35c"];
    for (let i = 0; i < 9; i += 1) {
      const bw = 40 + r() * 50;
      const bh = 90 + r() * 140;
      const x = -10 + i * 52 + r() * 10;
      c.fillStyle = cols[i % cols.length];
      c.globalAlpha = 0.92;
      c.fillRect(x, h * 0.58 - bh, bw, bh);
      c.fillStyle = "rgba(255,230,190,0.6)";
      for (let k = 0; k < 6; k += 1) c.fillRect(x + 6 + r() * (bw - 14), h * 0.58 - bh + 10 + r() * (bh - 20), 6, 9);
    }
    c.globalAlpha = 1;
    c.fillStyle = "#d8322a";
    c.beginPath();
    c.arc(w * 0.78, h * 0.2, 28, 0, Math.PI * 2);
    c.fill();
    const sea = c.createLinearGradient(0, h * 0.58, 0, h);
    sea.addColorStop(0, "#c95a3c");
    sea.addColorStop(0.4, "#6d4a73");
    sea.addColorStop(1, "#d7c9d9");
    c.fillStyle = sea;
    c.fillRect(0, h * 0.58, w, h);
    c.strokeStyle = "#20161c";
    c.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const x = 150 + i * 55;
      c.beginPath();
      c.moveTo(x, h * 0.7);
      c.lineTo(x + 4, h * 0.42);
      c.stroke();
      c.fillStyle = "#20161c";
      c.beginPath();
      c.moveTo(x - 24, h * 0.7);
      c.lineTo(x + 26, h * 0.7);
      c.lineTo(x + 16, h * 0.75);
      c.lineTo(x - 16, h * 0.75);
      c.fill();
    }
    grain(c, w, h, 0.08, 5);
  });

export const flagShelf = () =>
  canvas(768, 384, (c, w, h) => {
    c.fillStyle = "#3b2a1c";
    c.fillRect(0, 0, w, h);
    // the flag's blue canton with stars
    c.fillStyle = "#1d2440";
    c.fillRect(18, 18, w * 0.38, h * 0.45);
    c.fillStyle = "#e8e4da";
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 6; j += 1) c.fillRect(30 + j * 46 + (i % 2) * 23, 28 + i * 18, 5, 5);
    // rows of glasses, red and white stripes behind them
    const r = rng(8);
    const rows = 6;
    for (let i = 0; i < rows; i += 1) {
      const y = 18 + i * ((h - 36) / rows);
      const rh = (h - 36) / rows;
      c.fillStyle = i % 2 ? "#e8e1d3" : "#9d2a2a";
      c.fillRect(i < 3 ? w * 0.38 + 18 : 18, y, w, rh - 4);
      c.fillStyle = "#c79b62";
      c.fillRect(18, y + rh - 6, w - 36, 5);
      const startX = i < 3 ? w * 0.4 + 18 : 22;
      for (let x = startX; x < w - 30; x += 26 + r() * 6) {
        c.fillStyle = `hsla(${r() * 360},40%,${45 + r() * 30}%,0.85)`;
        c.fillRect(x, y + 10 + r() * 6, 17, rh - 22);
      }
    }
    c.strokeStyle = "#c8a06a";
    c.lineWidth = 16;
    c.strokeRect(8, 8, w - 16, h - 16);
  });

export const windowView = (seed: number) =>
  canvas(256, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0d1a33");
    g.addColorStop(0.55, "#1c2d4d");
    g.addColorStop(1, "#162536");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const r = rng(seed);
    // a neighbor's house with one lit window
    c.fillStyle = "#0e1726";
    c.fillRect(w * 0.15, h * 0.42, w * 0.7, h * 0.35);
    c.beginPath();
    c.moveTo(w * 0.1, h * 0.43);
    c.lineTo(w * 0.5, h * 0.28);
    c.lineTo(w * 0.9, h * 0.43);
    c.fill();
    c.fillStyle = "#e9b56a";
    c.globalAlpha = 0.85;
    c.fillRect(w * 0.6, h * 0.52, 22, 28);
    c.globalAlpha = 1;
    // bare branches
    c.strokeStyle = "rgba(10,16,28,0.9)";
    for (let k = 0; k < 14; k += 1) {
      c.lineWidth = 1 + r() * 2;
      c.beginPath();
      let x = r() * w;
      let y = h;
      c.moveTo(x, y);
      for (let s = 0; s < 6; s += 1) {
        x += (r() - 0.5) * 50;
        y -= 30 + r() * 40;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.fillStyle = "#0b1420";
    c.fillRect(0, h * 0.78, w, h);
  });

export const code = () =>
  canvas(640, 400, (c, w, h) => {
    c.fillStyle = "#14121d";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1d1a28";
    c.fillRect(0, 0, w, 26);
    ["#ff8877", "#c2b4d6", "#929fe0"].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(16 + i * 16, 13, 4.5, 0, Math.PI * 2);
      c.fill();
    });
    c.font = "15px ui-monospace, Menlo, monospace";
    const lines: [number, string, string][] = [
      [0, "#c2b4d6", "def lidar_scan(rover, room):"],
      [1, "#929fe0", "    points = []"],
      [1, "#929fe0", "    for angle in sweep(0, 360, step=0.5):"],
      [2, "#eee6e5", "        hit = rover.cast(angle)"],
      [2, "#ff8877", "        if hit.is_project:"],
      [3, "#eee6e5", "            points.append(highlight(hit))"],
      [2, "#929fe0", "        else:"],
      [3, "#eee6e5", "            points.append(hit)"],
      [1, "#c2b4d6", "    return PointCloud(points)"],
      [0, "#eee6e5", ""],
      [0, "#c2b4d6", "room = scan(\"bedroom\", after=\"bedtime\")"],
      [0, "#ff8877", "assert room.parents_asleep"],
    ];
    lines.forEach(([, col, t], i) => {
      c.fillStyle = "rgba(170,165,178,0.5)";
      c.fillText(String(i + 1).padStart(2, " "), 12, 52 + i * 26);
      c.fillStyle = col;
      c.fillText(t, 46, 52 + i * 26);
    });
  });

// DALL-E prints: the same picture at successive denoising steps.
export const print = (step: number, steps: number) =>
  canvas(256, 256, (c, w, h) => {
    const img = c.createLinearGradient(0, 0, 0, h);
    img.addColorStop(0, "#14183a");
    img.addColorStop(1, "#2c2546");
    c.fillStyle = img;
    c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(w * 0.3, h * 0.72, 4, w * 0.3, h * 0.72, 120);
    glow.addColorStop(0, "rgba(255,190,120,0.95)");
    glow.addColorStop(1, "rgba(255,190,120,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    // a little cardboard robot reading by the nightlight
    c.fillStyle = "#c79a62";
    c.fillRect(w * 0.52, h * 0.5, 62, 58);
    c.fillRect(w * 0.56, h * 0.34, 44, 36);
    c.fillStyle = "#1b1b24";
    c.fillRect(w * 0.6, h * 0.42, 8, 8);
    c.fillRect(w * 0.7, h * 0.42, 8, 8);
    c.strokeStyle = "#c79a62";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(w * 0.64, h * 0.34);
    c.lineTo(w * 0.62, h * 0.25);
    c.stroke();
    c.fillStyle = "#ff8877";
    c.beginPath();
    c.arc(w * 0.62, h * 0.24, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffe2b0";
    c.beginPath();
    c.arc(w * 0.3, h * 0.72, 9, 0, Math.PI * 2);
    c.fill();
    const t = 1 - step / (steps - 1); // 1 = pure noise
    if (t > 0) {
      const data = c.getImageData(0, 0, w, h);
      const r = rng(31 + step);
      for (let i = 0; i < data.data.length; i += 4) {
        const n = r() * 255;
        const m = t ** 0.8;
        data.data[i] = data.data[i] * (1 - m) + (n * 0.9 + r() * 40) * m;
        data.data[i + 1] = data.data[i + 1] * (1 - m) + n * m;
        data.data[i + 2] = data.data[i + 2] * (1 - m) + (n * 0.8 + r() * 60) * m;
      }
      c.putImageData(data, 0, 0);
    }
  });

export const clockFace = (now: Date) =>
  canvas(512, 512, (c, w, h) => {
    c.fillStyle = "#e9e4d8";
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2a2730";
    c.lineWidth = 6;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(w / 2 + Math.sin(a) * 210, h / 2 - Math.cos(a) * 210);
      c.lineTo(w / 2 + Math.sin(a) * 236, h / 2 - Math.cos(a) * 236);
      c.stroke();
    }
    // e-ink panel
    c.fillStyle = "#d4d0c5";
    c.fillRect(w * 0.27, h * 0.58, w * 0.46, h * 0.2);
    c.fillStyle = "#2a2730";
    c.font = "bold 30px ui-monospace, Menlo, monospace";
    c.textAlign = "center";
    c.fillText("38°  clear", w / 2, h * 0.66);
    c.font = "20px ui-monospace, Menlo, monospace";
    c.fillText("go to sleep.", w / 2, h * 0.73);
    const hr = ((now.getHours() % 12) + now.getMinutes() / 60) / 12;
    const mn = now.getMinutes() / 60;
    const hand = (f: number, len: number, wd: number, col: string) => {
      const a = f * Math.PI * 2;
      c.strokeStyle = col;
      c.lineWidth = wd;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(w / 2, h / 2);
      c.lineTo(w / 2 + Math.sin(a) * len, h / 2 - Math.cos(a) * len);
      c.stroke();
    };
    hand(hr, 130, 14, "#2a2730");
    hand(mn, 196, 9, "#2a2730");
    c.fillStyle = "#ff6a55";
    c.beginPath();
    c.arc(w / 2, h / 2, 12, 0, Math.PI * 2);
    c.fill();
  });

export const chineseBook = () =>
  canvas(256, 340, (c, w, h) => {
    c.fillStyle = "#f2c230";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#c8352b";
    c.fillRect(0, h * 0.68, w, h * 0.32);
    c.fillStyle = "#1f1b24";
    c.font = 'bold 96px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    c.textAlign = "center";
    c.fillText("中文", w / 2, h * 0.42);
    c.font = "22px sans-serif";
    c.fillText("Lesson 1", w / 2, h * 0.55);
    c.fillStyle = "#f7e9c9";
    c.fillText("歡迎來台灣", w / 2, h * 0.86);
  });

export const leatherTag = () =>
  canvas(256, 384, (c, w, h) => {
    c.fillStyle = "#b5733b";
    c.fillRect(0, 0, w, h);
    grain(c, w, h, 0.1, 6);
    // windowpane check
    c.fillStyle = "#cdb38c";
    c.fillRect(30, 120, w - 60, h - 160);
    c.strokeStyle = "#7a5a3c";
    c.lineWidth = 3;
    for (let x = 30; x < w - 30; x += 34) {
      c.beginPath();
      c.moveTo(x, 120);
      c.lineTo(x, h - 40);
      c.stroke();
    }
    for (let y = 120; y < h - 40; y += 34) {
      c.beginPath();
      c.moveTo(30, y);
      c.lineTo(w - 30, y);
      c.stroke();
    }
    c.fillStyle = "#efe6d6";
    c.fillRect(w / 2 - 50, h * 0.55, 100, 54);
    c.fillStyle = "#6b3e1e";
    c.font = "bold 34px Georgia, serif";
    c.textAlign = "center";
    c.fillText("SRK", w / 2, h * 0.55 + 39);
    c.setLineDash([6, 5]);
    c.strokeStyle = "#f2d7b0";
    c.lineWidth = 2;
    c.strokeRect(10, 10, w - 20, h - 20);
  });

export const mapTile = () =>
  canvas(512, 384, (c, w, h) => {
    c.fillStyle = "#3d6f9e";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e7e1d2";
    c.beginPath();
    c.moveTo(0, h * 0.35);
    c.bezierCurveTo(w * 0.3, h * 0.3, w * 0.5, h * 0.45, w, h * 0.38);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
    c.strokeStyle = "#3c3a42";
    c.lineWidth = 6;
    const r = rng(17);
    for (let k = 0; k < 9; k += 1) {
      c.beginPath();
      c.moveTo(r() * w, h * 0.4);
      c.lineTo(r() * w, h);
      c.stroke();
    }
    for (let k = 0; k < 70; k += 1) {
      c.fillStyle = r() < 0.4 ? "#a94a37" : "#f4f1ea";
      c.fillRect(r() * w, h * 0.42 + r() * h * 0.56, 12 + r() * 20, 12 + r() * 16);
    }
    c.fillStyle = "#5f8f4e";
    c.fillRect(w * 0.12, h * 0.55, 80, 60);
  });

// ---------------------------------------------------------------- sketches

export type SketchKind = "rover" | "arm" | "drone" | "matrix" | "play" | "hanzi" | "map" | "gear" | "manual";

export const PAPER: Record<string, string> = {
  white: "#f1ede3",
  yellow: "#f1d35a",
  blue: "#5d84c4",
  red: "#d8584a",
  green: "#79b06b",
};

function wobble(c: Ctx, pts: [number, number][], r: () => number, amt = 1.6) {
  c.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = x + (r() - 0.5) * amt;
    const jy = y + (r() - 0.5) * amt;
    if (i) c.lineTo(jx, jy);
    else c.moveTo(jx, jy);
  });
  c.stroke();
}
function rect(c: Ctx, x: number, y: number, w: number, h: number, r: () => number) {
  wobble(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], r);
}
function circ(c: Ctx, x: number, y: number, rad: number, r: () => number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
  }
  wobble(c, pts, r, 1.2);
}
function note(c: Ctx, text: string, x: number, y: number, size = 20) {
  c.font = `${size}px ${HAND}`;
  c.fillText(text, x, y);
}
function arrow(c: Ctx, x1: number, y1: number, x2: number, y2: number, r: () => number) {
  wobble(c, [[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2 - 10], [x2, y2]], r);
  const a = Math.atan2(y2 - y1, x2 - x1);
  wobble(c, [[x2 - Math.cos(a - 0.5) * 12, y2 - Math.sin(a - 0.5) * 12], [x2, y2], [x2 - Math.cos(a + 0.5) * 12, y2 - Math.sin(a + 0.5) * 12]], r);
}

export const sketch = (kind: SketchKind, paper: string, seed: number) =>
  canvas(512, 384, (c, w, h) => {
    const r = rng(seed);
    c.fillStyle = PAPER[paper] ?? PAPER.white;
    c.fillRect(0, 0, w, h);
    if (paper === "white") {
      c.strokeStyle = "rgba(120,150,200,0.25)";
      c.lineWidth = 1;
      for (let y = 40; y < h; y += 24) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
    }
    const ink = paper === "white" || paper === "yellow" ? "#24222c" : "#f4efe4";
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = 3;
    c.lineCap = "round";
    c.lineJoin = "round";

    if (kind === "rover") {
      // three tries at the wheel layout
      for (let k = 0; k < 3; k += 1) {
        const x = 30 + k * 160;
        rect(c, x, 140, 120, 60, r);
        rect(c, x + 20, 110, 70, 30, r);
        const wheels = k === 0 ? 2 : k === 1 ? 3 : 4;
        for (let i = 0; i < wheels; i += 1) circ(c, x + 15 + (i * 90) / Math.max(1, wheels - 1), 212, 16, r);
        if (k === 2) {
          wobble(c, [[x + 90, 110], [x + 120, 70], [x + 150, 80]], r);
          circ(c, x + 40, 100, 8, r);
        }
      }
      note(c, "v1", 70, 270);
      note(c, "v2 ?", 225, 270);
      note(c, "v3 !! arm + lidar", 350, 270);
      wobble(c, [[350, 290], [500, 285]], r);
    } else if (kind === "arm") {
      wobble(c, [[90, 320], [170, 320]], r);
      rect(c, 105, 290, 50, 30, r);
      wobble(c, [[130, 290], [190, 180], [320, 140], [370, 190]], r);
      [[130, 290], [190, 180], [320, 140]].forEach(([x, y]) => circ(c, x, y, 12, r));
      wobble(c, [[370, 190], [395, 175]], r);
      wobble(c, [[370, 190], [392, 212]], r);
      c.setLineDash([6, 8]);
      wobble(c, [[190, 180], [260, 90]], r);
      c.setLineDash([]);
      note(c, "θ1", 160, 250);
      note(c, "θ2", 230, 140);
      note(c, "IK??", 280, 80, 26);
      note(c, "screwdriver tip?", 340, 260);
    } else if (kind === "drone") {
      const cx = 256;
      const cy = 180;
      wobble(c, [[cx - 120, cy - 80], [cx + 120, cy + 80]], r);
      wobble(c, [[cx + 120, cy - 80], [cx - 120, cy + 80]], r);
      rect(c, cx - 30, cy - 22, 60, 44, r);
      [[-120, -80], [120, -80], [-120, 80], [120, 80]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 34, r));
      wobble(c, [[cx, cy + 22], [cx, cy + 110]], r);
      wobble(c, [[cx - 16, cy + 110], [cx + 16, cy + 110]], r);
      note(c, "gripper drops down", cx + 30, cy + 120);
      note(c, "umbrella??", 30, 40, 26);
      arrow(c, 150, 46, 200, 90, r);
    } else if (kind === "matrix") {
      for (let i = 0; i <= 3; i += 1) {
        wobble(c, [[40, 80 + i * 40], [160, 80 + i * 40]], r);
        wobble(c, [[40 + i * 40, 80], [40 + i * 40, 200]], r);
        wobble(c, [[220, 80 + i * 40], [340, 80 + i * 40]], r);
        wobble(c, [[220 + i * 40, 80], [220 + i * 40, 200]], r);
      }
      note(c, "×", 180, 150, 34);
      note(c, "=", 360, 150, 34);
      rect(c, 400, 80, 90, 120, r);
      note(c, "Σ a·b", 410, 150, 24);
      note(c, "row meets column", 60, 260);
      arrow(c, 300, 280, 430, 220, r);
    } else if (kind === "play") {
      c.lineWidth = 2;
      for (let x = 40; x < w; x += 60) wobble(c, [[x, 30], [x, h - 30]], r, 0.8);
      c.lineWidth = 3;
      [[120, 280], [200, 280], [256, 290], [310, 280], [390, 280]].forEach(([x, y]) => circ(c, x, y, 14, r));
      [[120, 200], [256, 210], [390, 200], [200, 150]].forEach(([x, y]) => {
        wobble(c, [[x - 12, y - 12], [x + 12, y + 12]], r);
        wobble(c, [[x + 12, y - 12], [x - 12, y + 12]], r);
      });
      arrow(c, 120, 266, 150, 120, r);
      wobble(c, [[150, 120], [90, 70]], r);
      arrow(c, 390, 266, 400, 140, r);
      arrow(c, 400, 140, 470, 100, r);
      note(c, "when does he commit?", 170, 60);
    } else if (kind === "hanzi") {
      c.font = '64px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      const chars = "我是工程師你好學習機器人".split("");
      chars.forEach((ch, i) => {
        c.globalAlpha = 0.6 + r() * 0.4;
        c.fillText(ch, 30 + (i % 6) * 78, 110 + Math.floor(i / 6) * 100);
      });
      c.globalAlpha = 1;
      note(c, "jī qì rén = robot", 40, 330);
      wobble(c, [[300, 300], [470, 300], [470, 350], [300, 350], [300, 300]], r);
    } else if (kind === "map") {
      for (let k = 0; k < 6; k += 1) {
        const pts: [number, number][] = [];
        for (let x = 20; x <= w - 20; x += 20) pts.push([x, 80 + k * 42 + Math.sin(x / 60 + k) * 22]);
        wobble(c, pts, r);
      }
      note(c, "Charles", 60, 70);
      note(c, "Back Bay", 330, 350);
      note(c, "Beacon Hill", 300, 60);
    } else if (kind === "gear") {
      const cx = 160;
      const cy = 190;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 64; i += 1) {
        const a = (i / 64) * Math.PI * 2;
        const rad = i % 4 < 2 ? 100 : 82;
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      wobble(c, pts, r, 0.8);
      circ(c, cx, cy, 22, r);
      circ(c, 340, 190, 36, r);
      note(c, "15 : 75", 300, 90, 26);
      note(c, "5:1 → more torque", 270, 300);
    } else if (kind === "manual") {
      c.font = `bold 34px ${HAND}`;
      c.fillText("USER MANUAL", 120, 60);
      wobble(c, [[120, 72], [400, 72]], r);
      note(c, "1. Press the red button", 40, 130, 22);
      note(c, "2. Wait for the robot to wake up", 40, 175, 22);
      note(c, "3. DO NOT get it wet", 40, 220, 22);
      note(c, "4. Batteries not included", 40, 265, 22);
      rect(c, 360, 230, 110, 90, r);
      circ(c, 390, 260, 10, r);
      circ(c, 440, 260, 10, r);
      wobble(c, [[385, 295], [445, 295]], r);
    }
    grain(c, w, h, 0.05, seed);
  });

function grain(c: Ctx, w: number, h: number, amt: number, seed: number) {
  const r = rng(seed * 97 + 1);
  const d = c.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - 0.5) * 255 * amt;
    d.data[i] += n;
    d.data[i + 1] += n;
    d.data[i + 2] += n;
  }
  c.putImageData(d, 0, 0);
}

// The framed resume on the wall by the door.
export const RESUME_LINES: [string, string][] = [
  ["Northeastern", "M.S. in AI and Robotics, 2027"],
  ["Northeastern", "B.S. in Computer Science and AI, 2026"],
];
export function drawResume(c: HTMLCanvasElement, logo: HTMLImageElement | null) {
  const x = c.getContext("2d")!;
  const w = c.width;
  const h = c.height;
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, w, h);
  if (logo && logo.width) {
    const lw = w * 0.62;
    const lh = (lw * logo.height) / logo.width;
    x.drawImage(logo, (w - lw) / 2, h * 0.08, lw, lh);
  }
  x.textAlign = "center";
  x.fillStyle = "#1d1b20";
  let y = h * 0.6;
  for (const [a, b] of RESUME_LINES) {
    x.font = 'bold 34px Georgia, "Times New Roman", serif';
    x.fillText(a, w / 2, y);
    x.font = '30px Georgia, "Times New Roman", serif';
    x.fillText(b, w / 2, y + 42);
    y += 130;
  }
}
