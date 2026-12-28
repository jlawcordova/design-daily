// The table the card is lying on: loud 80s paper shapes, like the collage the
// reference cards were photographed on. Flat Canvas 2D, in card units around
// the card's centre, so the shapes peek out from behind it on any screen.
import { reseed, rnd } from "./ink.ts";

const INK = "#1c1b1b", CREAM = "#faf3e1", ORANGE = "#e0561f", YELLOW = "#efe03a", BLUE = "#4b6cf2";

export function drawTable(w: number, h: number, dpr: number, cx: number, cy: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext("2d")!;
  reseed(21);
  c.fillStyle = CREAM;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.translate(cx * dpr, cy * dpr);
  c.scale(scale * dpr, scale * dpr);

  const band = (deg: number, x: number, y: number, bw: number, bh: number, fill: string) => {
    c.save();
    c.rotate((deg * Math.PI) / 180);
    c.fillStyle = fill;
    c.fillRect(x, y, bw, bh);
    c.restore();
  };

  // black sheet across the top, an orange band, a black line under it
  band(-14, -4000, -4000, 8000, 3890, INK);
  band(-14, -4000, -110, 8000, 210, ORANGE);
  band(-14, -4000, 100, 8000, 58, INK);

  // the same again below the card, for tall screens
  band(-14, -4000, 610, 8000, 92, YELLOW);
  band(-14, -4000, 702, 8000, 3000, INK);

  // dust on the black sheets
  for (let i = 0; i < 1500; i++) {
    const x = (rnd() - 0.5) * 4200, y = (rnd() - 0.5) * 3600, line = -x * 0.249;
    if (y > line - 140 && y < line + 750) continue;
    c.fillStyle = `rgb(250 243 225 / ${0.12 + rnd() * 0.3})`;
    c.beginPath();
    c.arc(x, y, 1.2 + rnd() * 2.6, 0, 7);
    c.fill();
  }

  // a scatter of confetti
  c.strokeStyle = CREAM;
  c.lineCap = "round";
  c.lineWidth = 6.5;
  const spots: [number, number][] = [];
  for (let i = 0; i < 5200 && spots.length < 620; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd());
    const x = -470 + Math.cos(a) * r * 350, y = -330 + Math.sin(a) * r * 270 * (1 + 0.2 * Math.sin(a * 3));
    if (spots.some(([u, v]) => (u - x) ** 2 + (v - y) ** 2 < 17 ** 2)) continue;
    spots.push([x, y]);
    const b = rnd() * 3.1416;
    c.beginPath();
    c.moveTo(x - Math.cos(b) * 8, y - Math.sin(b) * 8);
    c.lineTo(x + Math.cos(b) * 8, y + Math.sin(b) * 8);
    c.stroke();
  }

  // yellow bars, top right
  c.save();
  c.rotate((-14 * Math.PI) / 180);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = YELLOW;
    c.beginPath();
    const y = -560 + i * 72;
    c.moveTo(560 + i * 14, y);
    c.lineTo(860 + i * 14, y);
    c.lineTo(842 + i * 14, y + 40);
    c.lineTo(542 + i * 14, y + 40);
    c.fill();
  }
  c.restore();

  // blue and black zebra block, bottom left
  c.save();
  c.translate(-520, 330);
  c.rotate((9 * Math.PI) / 180);
  c.fillStyle = INK;
  c.fillRect(-170, -190, 420, 400);
  c.fillStyle = BLUE;
  for (let i = 0; i < 8; i++) c.fillRect(-170, -190 + i * 52, 420, 27);
  c.restore();

  // orange disc with a dot screen running out of it, bottom right
  c.save();
  c.beginPath();
  c.arc(470, 380, 215, 0, 7);
  c.fillStyle = ORANGE;
  c.fill();
  c.clip();
  c.fillStyle = INK;
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 26; x++) {
      const px = 250 + x * 19 + (y % 2) * 9.5, py = 160 + y * 17;
      const r = 6.4 * Math.max(0, (py - 210) / 390);
      if (r < 0.6) continue;
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.fill();
    }
  c.restore();
  return canvas;
}
