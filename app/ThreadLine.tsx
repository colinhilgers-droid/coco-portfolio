"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
// One loop of the braid: where it ends, and how far the line moves away
type Lobe = { end: Point; height: number };

const n = (value: number) => value.toFixed(1);

// How steeply a braid starts (a single loop opens faster, to clear its word)
function openingSlope(start: Point, lobes: Lobe[]): number {
  const steepness = lobes.length === 1 ? 5 : 2.4;
  return (steepness * lobes[0].height) / (lobes[0].end.x - start.x);
}

// A braid made of a single line: it goes to the right, turns around the last
// word, and comes back on the other side of every loop.
function braid(start: Point, lobes: Lobe[]): string {
  const points = [start, ...lobes.map((lobe) => lobe.end)];
  const last = lobes.length - 1;

  const strand = (firstSide: number) => {
    const side = (i: number) => (i % 2 === 0 ? firstSide : -firstSide);
    const slope = (i: number) => {
      const steep = (k: number) =>
        (2.4 * lobes[k].height) / (points[k + 1].x - points[k].x);
      if (i === 0) return side(0) * openingSlope(start, lobes);
      return (side(i) * (steep(i - 1) + steep(i))) / 2;
    };

    return lobes.map((lobe, i) => {
      const from = points[i];
      const to = points[i + 1];
      const isTurn = i === last;
      const peakX = from.x + (to.x - from.x) * (isTurn ? 0.55 : 0.5);
      const peak = {
        x: peakX,
        y: (from.y + to.y) / 2 + side(i) * lobe.height,
      };
      const a = peak.x - from.x;
      const b = to.x - peak.x;
      return {
        from,
        to,
        peak,
        c1: { x: from.x + a * 0.4, y: from.y + slope(i) * a * 0.4 },
        c2: { x: peak.x - a * 0.45, y: peak.y },
        c3: { x: peak.x + b * (isTurn ? 0.6 : 0.45), y: peak.y },
        c4: isTurn
          ? { x: to.x, y: to.y + side(i) * lobe.height * 0.6 }
          : { x: to.x - b * 0.4, y: to.y - slope(i + 1) * b * 0.4 },
      };
    });
  };

  const p = (point: Point) => `${n(point.x)} ${n(point.y)}`;
  const go = strand(1)
    .map((s) => `C${p(s.c1)} ${p(s.c2)} ${p(s.peak)} C${p(s.c3)} ${p(s.c4)} ${p(s.to)}`)
    .join(" ");
  const back = strand(-1)
    .reverse()
    .map((s) => `C${p(s.c4)} ${p(s.c3)} ${p(s.peak)} C${p(s.c2)} ${p(s.c1)} ${p(s.from)}`)
    .join(" ");

  return `${go} ${back}`;
}

// Equal loops between two points, about as wide as requested
function between(from: Point, to: Point, width: number, height: number): Lobe[] {
  const count = Math.max(1, Math.round((to.x - from.x) / width));
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / count;
    return {
      end: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
      height,
    };
  });
}

export default function ThreadLine() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [line, setLine] = useState({ path: "", width: 0, height: 0 });

  useEffect(() => {
    const cover = svgRef.current?.parentElement;
    if (!cover) return;

    const find = (selector: string) => cover.querySelector<HTMLElement>(selector);
    const logo = find(".logo");
    const links = Array.from(cover.querySelectorAll<HTMLElement>(".nav-links a"));
    const photo = find(".hero-image");
    const title = find(".hero h1");
    const intro = find(".hero-intro");
    const discover = find(".hero-text a");
    if (!logo || links.length === 0 || !photo || !title || !intro || !discover) return;

    const draw = () => {
      const origin = cover.getBoundingClientRect();
      const box = (element: HTMLElement | Range) => {
        const r = element.getBoundingClientRect();
        return {
          left: r.left - origin.left,
          right: r.right - origin.left,
          top: r.top - origin.top,
          bottom: r.bottom - origin.top,
          middle: (r.top + r.bottom) / 2 - origin.top,
        };
      };
      const isPhone = window.innerWidth <= 700;
      const logoBox = box(logo);
      const linkBoxes = links.map(box);
      const photoBox = box(photo);
      const introBox = box(intro);
      const discoverBox = box(discover);
      const margin = logoBox.left;
      const y = logoBox.middle;

      // 1. Around the logo and the menu
      const start = { x: margin - (isPhone ? 13 : 32), y };
      const afterLogo = { x: logoBox.right + (isPhone ? 20 : 62), y };
      const beforeMenu = { x: linkBoxes[0].left - (isPhone ? 30 : 34), y };
      const menuEnd = {
        x: linkBoxes[linkBoxes.length - 1].right + (isPhone ? 13 : 30),
        y,
      };
      const menu: Lobe[] = isPhone
        ? [{ end: menuEnd, height: 19 }]
        : linkBoxes.map((link, i) => ({
            end:
              i === linkBoxes.length - 1
                ? menuEnd
                : { x: (link.right + linkBoxes[i + 1].left) / 2, y },
            height: 25,
          }));
      const topLobes: Lobe[] = [
        { end: afterLogo, height: isPhone ? 20 : 32 },
        ...between(afterLogo, beforeMenu, isPhone ? 120 : 270, isPhone ? 14 : 30),
        ...menu,
      ];
      const top = braid(start, topLobes);

      // 2. Under the title, then around "Discover the work"
      const words = document.createRange();
      words.selectNodeContents(title);
      const titleRight = box(words).right;
      const fontSize = parseFloat(getComputedStyle(title).fontSize);
      const baseline = box(title).bottom - fontSize * 0.17;
      const underTitle = (baseline + introBox.top + 6) / 2;
      const turn = {
        x: discoverBox.right + (isPhone ? 24 : 32),
        y: discoverBox.middle,
      };

      let entry: Point;
      let lobes: Lobe[];
      if (isPhone) {
        entry = { x: margin - 17, y: discoverBox.middle };
        lobes = [{ end: turn, height: 25 }];
      } else {
        entry = { x: margin - 26, y: underTitle };
        const middle = { x: titleRight + 10, y: underTitle };
        const beforeLink = { x: discoverBox.left - 44, y: discoverBox.middle };
        const small = Math.min(13, (introBox.top + 6 - baseline) / 2 - 8);
        lobes = [
          ...between(entry, middle, 300, Math.max(6, small)),
          ...between(middle, beforeLink, 330, 24),
          { end: turn, height: 30 },
        ];
      }
      const bottom = braid(entry, lobes);

      // 3. Down the left side of the photo, from the menu to the title
      const left = margin * 0.2;
      const right = margin * 0.62;
      const span = entry.y - y;
      const a = { x: left, y: y + Math.min(span * 0.18, 110) };
      const b = { x: right, y: y + span * 0.55 };
      const c = { x: margin * 0.36, y: y + span * 0.88 };
      const p = (point: Point) => `${n(point.x)} ${n(point.y)}`;
      // Keep the same direction at each junction, so that the line stays smooth
      const topSlope = openingSlope(start, topLobes);
      const bottomSlope = openingSlope(entry, lobes);
      const reach = margin * 0.3;
      const side = [
        `C${n(start.x - reach)} ${n(y + reach * topSlope)} ${n(a.x)} ${n(y + (a.y - y) * 0.55)} ${p(a)}`,
        `C${n(a.x)} ${n(a.y + (b.y - a.y) * 0.4)} ${n(b.x)} ${n(a.y + (b.y - a.y) * 0.6)} ${p(b)}`,
        `C${n(b.x)} ${n(b.y + (c.y - b.y) * 0.45)} ${n(c.x)} ${n(b.y + (c.y - b.y) * 0.6)} ${p(c)}`,
        `C${n(c.x)} ${n(c.y + (entry.y - c.y) * 0.6)} ${n(entry.x - reach)} ${n(entry.y - reach * bottomSlope)} ${p(entry)}`,
      ].join(" ");

      // 4. Leave towards the gallery
      const exit = `C${n(entry.x - reach)} ${n(entry.y + reach * bottomSlope)} ${n(margin * 0.3)} ${n(entry.y + (origin.height - entry.y) * 0.4)} ${n(margin * 0.28)} ${n(origin.height)}`;

      setLine({
        path: `M${p(start)} ${top} ${side} ${bottom} ${exit}`,
        width: origin.width,
        height: origin.height,
      });
    };

    draw();
    const observer = new ResizeObserver(draw);
    [cover, logo, title, intro, discover, photo, ...links].forEach((element) =>
      observer.observe(element)
    );
    return () => observer.disconnect();
  }, []);

  return (
    <svg
      ref={svgRef}
      className="thread-line"
      viewBox={`0 0 ${line.width || 1} ${line.height || 1}`}
      aria-hidden="true"
    >
      {line.path && <path d={line.path} pathLength={1} />}
    </svg>
  );
}
