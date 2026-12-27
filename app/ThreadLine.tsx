"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number; cx: number; cy: number };
// One loop of the braid: where it ends, and how far the line moves away
type Lobe = { end: Point; height: number };

// One piece of the curve, with points measured along it
type Segment = { d: string; samples: Point[]; length: number };
// The line is cut into pieces: only the piece being drawn has to be repainted
type Piece = { d: string; length: number };

const SEGMENTS_PER_PIECE = 24;
const n = (value: number) => value.toFixed(1);

// Smoothest curve through all the points (natural cubic spline): direction and
// curvature never jump, so the line has no visible angle.
function smoothCurve(points: Point[]): Segment[] {
  const count = points.length;
  if (count < 3) return [];

  const h = points
    .slice(1)
    .map((p, i) => Math.max(1, Math.sqrt(Math.hypot(p.x - points[i].x, p.y - points[i].y))));

  // Second derivatives of one coordinate (tridiagonal system)
  const solve = (v: number[]) => {
    const c = new Array<number>(count).fill(0);
    const d = new Array<number>(count).fill(0);
    for (let i = 1; i < count - 1; i++) {
      const right = 6 * ((v[i + 1] - v[i]) / h[i] - (v[i] - v[i - 1]) / h[i - 1]);
      const pivot = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1];
      c[i] = h[i] / pivot;
      d[i] = (right - h[i - 1] * d[i - 1]) / pivot;
    }
    const m = new Array<number>(count).fill(0);
    for (let i = count - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
    return m;
  };

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const mx = solve(xs);
  const my = solve(ys);

  return h.map((step, i) => {
    const controls = (v: number[], m: number[]) => {
      const chord = (v[i + 1] - v[i]) / step;
      const startSlope = chord - (step * (2 * m[i] + m[i + 1])) / 6;
      const endSlope = chord + (step * (m[i] + 2 * m[i + 1])) / 6;
      return [v[i] + (startSlope * step) / 3, v[i + 1] - (endSlope * step) / 3];
    };
    const [x1, x2] = controls(xs, mx);
    const [y1, y2] = controls(ys, my);
    const samples = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
      const t = k / 8;
      const u = 1 - t;
      const at = (a: number, b: number, c: number, e: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
      return { x: at(xs[i], x1, x2, xs[i + 1]), y: at(ys[i], y1, y2, ys[i + 1]) };
    });
    return {
      d: `C${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(xs[i + 1])} ${n(ys[i + 1])}`,
      samples,
      length: samples
        .slice(1)
        .reduce((sum, q, k) => sum + Math.hypot(q.x - samples[k].x, q.y - samples[k].y), 0),
    };
  });
}

// A braid: the line goes to the right, turns around the last word, and comes
// back on the other side of every loop.
function braid(start: Point, lobes: Lobe[]): Point[] {
  const ends = [start, ...lobes.map((lobe) => lobe.end)];
  const last = lobes.length - 1;
  const peak = (i: number, direction: number): Point => ({
    x: ends[i].x + (ends[i + 1].x - ends[i].x) * (i === last ? 0.56 : 0.5),
    y:
      (ends[i].y + ends[i + 1].y) / 2 +
      (i % 2 === 0 ? direction : -direction) * lobes[i].height,
  });

  const go = lobes.flatMap((lobe, i) => [peak(i, 1), lobe.end]);
  const back = lobes.map((_, i) => [peak(i, -1), ends[i]]).reverse().flat();
  return [start, ...go, ...back];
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

// Circle a word, like with a pen: the circle opens slightly while turning.
// Angles are in degrees (0 = right, 90 = bottom, 180 = left, 270 = top).
function circle(box: Box, padX: number, padY: number, from: number, to: number): Point[] {
  const steps = Math.max(4, Math.round(Math.abs(to - from) / 32));
  const rx = (box.right - box.left) / 2 + padX;
  const ry = (box.bottom - box.top) / 2 + padY;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const angle = ((from + (to - from) * t) * Math.PI) / 180;
    const open = 0.95 + 0.13 * t;
    return {
      x: box.cx + rx * open * Math.cos(angle),
      y: box.cy + ry * open * Math.sin(angle),
    };
  });
}

// The word "Coco", written without lifting the pen.
// One unit is the height of a small letter; (0, 0) is on the writing line, at the C.
type Pair = [number, number];

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i): Pair => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
}

const capitalC = (from: number, steps: number) => arc(0.35, -0.85, 0.74, 0.88, from, 72, steps);
const smallO = (x: number) => arc(x, -0.5, 0.44, 0.5, 190, 625, 11);

const LETTERS: Pair[] = [
  [1.12, -0.24],
  ...smallO(1.88),
  [2.62, -0.93],
  // Small c, with a tiny hook at the top
  [3.57, -0.925],
  [3.75, -0.95],
  [3.66, -1.03],
  ...arc(3.3, -0.5, 0.46, 0.52, 262, 75, 5),
  [3.93, -0.22],
  ...smallO(4.66),
  [5.5, -0.76],
];

// Top of the page: the line starts with the C
const COCO = [...capitalC(318, 10), ...LETTERS];

// Bottom of the page: the line arrives from the left, signs, and draws a heart
const SIGNATURE: Pair[] = [
  [-0.34, -0.88],
  [0.26, -1.27],
  [0.76, -1.37],
  [0.98, -1.58],
  [0.7, -1.75],
  ...capitalC(255, 7),
  ...LETTERS,
  [6.05, -0.33],
  [7.1, 0.1],
  [8.05, -0.75],
  [8.3, -1.45],
  [7.9, -1.76],
  [7.42, -1.5],
  [7.24, -1.22],
  [7.1, -1.42],
  [6.62, -1.76],
  [6.16, -1.42],
  [6.42, -0.72],
  [7.1, 0.02],
  [7.95, 0.46],
];

const write = (word: Pair[], x: number, y: number, unit: number): Point[] =>
  word.map(([a, b]) => ({ x: x + a * unit, y: y + b * unit }));

export default function ThreadLine() {
  const topRef = useRef<SVGSVGElement>(null);
  const restRef = useRef<SVGGElement>(null);
  const [line, setLine] = useState({
    top: "",
    pieces: [] as Piece[],
    width: 0,
    split: 0,
    height: 0,
  });

  // Moment when the top of the line is completely drawn (5 s animation in the CSS)
  const topDoneAt = useRef(0);

  // Position of the "pen" on the second part of the line
  const pen = useRef({
    drawn: 0,
    total: 0,
    width: 0,
    restart: true,
    // For each point of the line: distance from the start, lowest height so far
    distances: [] as number[],
    heights: [] as number[],
  });

  useEffect(() => {
    const page = topRef.current?.parentElement;
    if (!page) return;
    topDoneAt.current = performance.now() + 4700;

    const find = (selector: string) => page.querySelector<HTMLElement>(selector);
    const all = (selector: string) =>
      Array.from(page.querySelectorAll<HTMLElement>(selector));

    const draw = () => {
      const logo = find(".logo");
      const logoName = find(".logo-name");
      const links = all(".nav-links a");
      const hero = find(".hero");
      const title = find(".hero h1");
      const intro = find(".hero-intro");
      const discover = find(".hero-text a");
      if (!logo || !logoName || !links.length || !hero || !title || !intro || !discover) return;

      const origin = page.getBoundingClientRect();
      const width = origin.width;
      const box = (...elements: (HTMLElement | Range)[]): Box => {
        const rects = elements
          .map((element) => element.getBoundingClientRect())
          .filter((r) => r.width > 0);
        const left = Math.min(...rects.map((r) => r.left)) - origin.left;
        const right = Math.max(...rects.map((r) => r.right)) - origin.left;
        const top = Math.min(...rects.map((r) => r.top)) - origin.top;
        const bottom = Math.max(...rects.map((r) => r.bottom)) - origin.top;
        return { left, right, top, bottom, cx: (left + right) / 2, cy: (top + bottom) / 2 };
      };
      const words = (element: HTMLElement) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range;
      };

      const isPhone = window.innerWidth <= 700;
      const logoBox = box(logo);
      const linkBoxes = links.map((link) => box(link));
      const introBox = box(intro);
      const discoverBox = box(discover);
      const heroBottom = box(hero).bottom;
      const margin = logoBox.left;
      const y = logoBox.cy;
      const points: Point[] = [];

      // 1. Write the name, then wave around the menu and come back under the logo
      const afterLogo = { x: logoBox.right + (isPhone ? 24 : 58), y };
      const beforeMenu = { x: linkBoxes[0].left - (isPhone ? 24 : 36), y };
      // Too little room for a wave between the logo and the menu: cross once, halfway
      const tight = beforeMenu.x - afterLogo.x < 60;
      if (tight) afterLogo.x = (logoBox.right + linkBoxes[0].left) / 2;
      const lastLink = linkBoxes[linkBoxes.length - 1];
      const menuEnd = { x: lastLink.right + (isPhone ? 15 : 34), y };
      const menu: Lobe[] = isPhone
        ? [{ end: menuEnd, height: 24 }]
        : linkBoxes.map((link, i) => ({
            end:
              i === linkBoxes.length - 1
                ? menuEnd
                : { x: (link.right + linkBoxes[i + 1].left) / 2, y },
            height: 27,
          }));
      const nameBox = box(logoName);
      const nameUnit = (nameBox.right - nameBox.left) / 5.5;
      points.push(
        ...write(COCO, nameBox.left + nameUnit * 0.39, y + nameUnit * 0.72, nameUnit),
        ...braid(afterLogo, [
          ...(tight
            ? []
            : between(afterLogo, beforeMenu, isPhone ? 130 : 290, isPhone ? 14 : 34)),
          ...menu,
        ]),
        ...(tight ? [{ x: nameBox.right - 8, y: y + 17 }] : []),
        { x: (margin + afterLogo.x) / 2, y: y + (isPhone ? 27 : 37) }
      );

      // 2. Under the title, then around "Discover the work"
      const titleRight = box(words(title)).right;
      const fontSize = parseFloat(getComputedStyle(title).fontSize);
      const baseline = box(title).bottom - fontSize * 0.17;
      const introTop = introBox.top + 6;
      const underTitle = (baseline + introTop) / 2;
      const turn = { x: discoverBox.right + (isPhone ? 26 : 34), y: discoverBox.cy };
      let entry: Point;
      let lobes: Lobe[];
      if (isPhone) {
        entry = { x: margin - 18, y: discoverBox.cy };
        lobes = [{ end: turn, height: 27 }];
      } else {
        entry = { x: margin - 30, y: underTitle };
        const middle = { x: titleRight + 14, y: underTitle };
        const beforeLink = { x: discoverBox.left - 48, y: discoverBox.cy };
        lobes = [
          ...between(entry, middle, 300, Math.max(6, (introTop - baseline) / 2 - 9)),
          ...between(middle, beforeLink, 340, 26),
          { end: turn, height: 32 },
        ];
      }

      // Down the left side (this part is hidden behind the cover photo)
      const span = entry.y - y;
      points.push(
        { x: margin * 0.24, y: y + Math.min(span * 0.16, 90) },
        { x: margin * 0.5, y: y + span * 0.5 },
        { x: margin * 0.24, y: y + span * 0.86 }
      );
      points.push(...braid(entry, lobes));
      points.push({ x: margin * 0.3, y: entry.y + (heroBottom - entry.y) * 0.45 });
      const splitIndex = points.length;
      points.push({ x: margin * 0.34, y: heroBottom });

      // 3. Through the gallery
      const button = find(".shuffle-button");
      const heading = find(".section-heading");
      const grid = find(".photo-grid.is-placed");
      const footerLink = find("footer a");
      const signature = find(".signature");
      const about = find(".about");
      if (heading && grid) {
        const headingBox = box(heading);
        const gridBox = box(grid);
        const edge = gridBox.left; // free space on each side of the photos
        const free = headingBox.top - heroBottom;

        // Swing to the right above the heading, and circle the shuffle button
        points.push(
          { x: width * 0.24, y: heroBottom + free * 0.62 },
          { x: width * 0.6, y: heroBottom + free * 0.3 }
        );
        if (button) {
          points.push(
            ...circle(box(button), isPhone ? 15 : 30, isPhone ? 16 : 25, 285, 285 + 545)
          );
        }

        // Back to the left, then dive behind the first photo
        const gap = (headingBox.bottom + gridBox.top) / 2;
        points.push({ x: width * 0.64, y: gap - 6 }, { x: width * 0.42, y: gap + 16 });

        // Titles of the photos, grouped by rows
        const captions = all(".photo-grid article .photo-caption").map((caption) => {
          const heading2 = caption.querySelector("h2")!;
          const place = caption.querySelector("span");
          return box(words(heading2), ...(place?.textContent ? [words(place)] : []));
        });
        captions.sort((a, b) => a.top - b.top);
        const rows: Box[][] = [];
        captions.forEach((caption) => {
          const row = rows[rows.length - 1];
          if (row && caption.top - row[0].top < 45) row.push(caption);
          else rows.push([caption]);
        });

        const padX = isPhone ? 15 : 26;
        const padY = isPhone ? 9 : 10;
        // Wide round turn beside the photos, from one height to another.
        // "enter" and "leave" say how far the turn starts and ends inside the photo.
        const swing = (
          onRight: boolean,
          fromY: number,
          toY: number,
          enter: number,
          leave: number
        ) => {
          const outside = isPhone ? 5 : edge * 0.24;
          const at = (x: number) => (onRight ? width - x : x);
          const arc = (inside: number, y0: number, y1: number, opening: boolean) => {
            const rx = edge + inside - outside;
            return [0, 0.14, 0.28, 0.42, 0.58, 0.72, 0.86, 1].map((t) => {
              const angle = (t * Math.PI) / 2;
              return opening
                ? {
                    x: at(edge + inside - rx * Math.sin(angle)),
                    y: y1 - (y1 - y0) * Math.cos(angle),
                  }
                : {
                    x: at(outside + rx * (1 - Math.cos(angle))),
                    y: y0 + (y1 - y0) * Math.sin(angle),
                  };
            });
          };
          const lastOf = <T,>(list: T[]) => list[list.length - 1];
          const half = (toY - fromY) / 2;
          const tall = (inside: number) =>
            Math.min(half, Math.max(34, (edge + inside - outside) * 1.6));
          const down = arc(enter, fromY, fromY + tall(enter), true);
          const back = arc(leave, toY - tall(leave), toY, false);
          const straight = back[0].y - lastOf(down).y;
          return [
            ...down,
            ...(straight > 60 ? [{ x: lastOf(down).x, y: lastOf(down).y + straight / 2 }] : []),
            ...(straight < 4 ? back.slice(1) : back),
          ];
        };
        const inside = isPhone ? 34 : 60;

        // How the line reaches each row: "under" crosses behind the photos in
        // diagonal, "right" and "left" turn in the free space beside them.
        type Way = "under" | "right" | "left";
        const ways: Way[] = [];
        let unders = 0;
        rows.forEach((_, i) => {
          const before = ways[i - 1];
          if (before === "right") ways.push("left");
          else if (unders < 3) ways.push("under");
          else ways.push("right");
          unders = ways[i] === "under" ? unders + 1 : 0;
        });

        let previousY = gap;
        let enter = inside;
        let goRight = true;
        const ringOf = (caption: Box) => (caption.bottom - caption.top) / 2 + padY;

        rows.forEach((row, index) => {
          const way = ways[index];
          const nextWay = ways[index + 1];
          goRight = way !== "right";
          row.sort((a, b) => (goRight ? a.left - b.left : b.left - a.left));

          const first = row[0];
          const last = row[row.length - 1];
          const next = rows[index + 1];
          const target = next && next.reduce((a, b) => (b.left < a.left ? b : a));
          const crossesBack =
            nextWay === "under" && !!target && last.left - target.left > width * 0.2;

          if (way === "under") {
            // Come out from behind the photo, on the right of the title
            points.push({
              x: first.right + (isPhone ? 62 : 118),
              y: first.cy - (isPhone ? 36 : 52),
            });
          } else {
            // Arrive under the first title, so that its letters are never crossed
            const ring = ringOf(first) * 0.95;
            points.push(
              ...swing(
                way === "right",
                previousY,
                goRight ? first.cy + ring : first.cy + ring * 0.6,
                enter,
                goRight ? -4 : inside
              )
            );
          }

          row.forEach((caption, i) => {
            const before = row[i - 1];
            if (before && Math.abs(caption.cx - before.cx) > 260) {
              // A soft wave between two titles
              points.push({
                x: goRight
                  ? (before.right + caption.left) / 2 + 20
                  : (before.left + caption.right) / 2 - 20,
                y: (before.cy + caption.cy) / 2 - 7,
              });
            }

            let from = goRight ? 108 : 70;
            let to = goRight ? 108 - 400 : 70 + 400;
            if (way === "under" && i === 0) {
              // Turn the other way round, and leave to the right (or to the left)
              from = 58;
              to = row.length === 1 && crossesBack ? 58 + 400 : 58 + 590;
            } else if (goRight && i === row.length - 1 && crossesBack) {
              // Turn back towards the left
              to = 108 - 592;
            }
            points.push(...circle(caption, padX, padY, from, to));
          });

          previousY = last.cy + ringOf(last) * 1.08;
          enter = inside;
          if (!goRight) {
            // Keep moving in the same direction after the last circle of the row
            const exitX = last.cx - ((last.right - last.left) / 2 + padX) * 0.42;
            enter = Math.min(inside, exitX - edge - 12);
          } else if (way === "under" && row.length === 1) {
            previousY = last.cy - 2;
          }

          if (nextWay === "under" && target) {
            const middle = (last.cy + target.cy) / 2;
            if (crossesBack) {
              // Long diagonal behind the photos of the next row
              points.push({
                x: last.left - (isPhone ? 40 : 95),
                y: last.cy + ringOf(last) + 6,
              });
            } else {
              // Same side: a hidden loop behind the next photo
              points.push(
                { x: last.right + width * 0.16, y: last.cy + 8 },
                { x: last.right + width * 0.25, y: middle }
              );
            }
          }
        });

        // 4. Sign with a heart, then down to the contact link
        if (about && signature && footerLink) {
          const aboutBox = box(about);
          const signBox = box(signature);
          const linkBox = box(footerLink);
          if (goRight) {
            const turnY = aboutBox.top - (isPhone ? 22 : 40);
            points.push(...swing(true, previousY, turnY, inside, inside));
            previousY = turnY;
            enter = inside;
          }
          const unit = (signBox.bottom - signBox.top) / 2.3;
          const signX = signBox.left + unit * (isPhone ? 0.75 : 1);
          const signY = signBox.top + unit * 1.95;
          points.push(
            ...swing(false, previousY, signY - unit * 0.52, enter, signX - unit * 0.98 - edge),
            ...write(SIGNATURE, signX, signY, unit)
          );

          // In the free space on the right of the text
          const side = width - (width - signBox.right) * (isPhone ? 0.33 : 0.44);
          points.push(
            // Wide screens: stay above the text until its right edge
            ...(signBox.right - signX > unit * 9.2
              ? [{ x: signBox.right, y: signBox.bottom + 16 }]
              : []),
            { x: side - unit * 0.42, y: signY + unit * 0.92 },
            { x: side, y: signY + unit * 1.9 },
            { x: side, y: (signY + unit * 1.9 + aboutBox.bottom) / 2 }
          );
          if (linkBox.left < width * 0.4) {
            // Phones: the link is on the left, arrive under it
            points.push(
              { x: side, y: linkBox.top - 90 },
              { x: side - 9, y: linkBox.top - 34 },
              { x: side - 42, y: linkBox.cy + 6 },
              { x: width * 0.68, y: linkBox.bottom + 11 },
              ...circle(linkBox, 15, 12, 62, 62 + 345)
            );
          } else {
            points.push(
              { x: side, y: linkBox.top - 50 },
              ...circle(linkBox, 26, 18, 38, 38 + 345)
            );
          }
        }
      }

      const segments = smoothCurve(points);
      const rest = segments.slice(splitIndex);

      const pieces: Piece[] = [];
      const distances: number[] = [];
      const heights: number[] = [];
      let distance = 0;
      let lowest = 0;
      for (let i = 0; i < rest.length; i += SEGMENTS_PER_PIECE) {
        const part = rest.slice(i, i + SEGMENTS_PER_PIECE);
        const from = part[0].samples[0];
        pieces.push({
          d: `M${n(from.x)} ${n(from.y)} ${part.map((segment) => segment.d).join(" ")}`,
          length: part.reduce((sum, segment) => sum + segment.length, 0),
        });
      }
      rest.forEach((segment) => {
        distance += segment.length;
        lowest = Math.max(lowest, ...segment.samples.map((q) => q.y));
        distances.push(distance);
        heights.push(lowest);
      });
      Object.assign(pen.current, { distances, heights, total: distance });

      setLine({
        top: `M${n(points[0].x)} ${n(points[0].y)} ${segments
          .slice(0, splitIndex)
          .map((segment) => segment.d)
          .join(" ")}`,
        pieces,
        width,
        split: Math.ceil(heroBottom),
        height: Math.floor(origin.height),
      });
    };

    // Draw again when the window changes, or when the photos move (shuffle)
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    schedule();

    const resizes = new ResizeObserver(schedule);
    resizes.observe(page);
    all(".logo, .nav-links a, .hero h1, .hero-intro, .hero-text a").forEach((element) =>
      resizes.observe(element)
    );
    const moves = new MutationObserver((changes) => {
      // New order of the photos: start drawing again from the shuffle button
      if (changes.some((change) => change.type === "childList")) {
        pen.current.restart = true;
      }
      schedule();
    });
    const gallery = find(".photo-grid");
    if (gallery) {
      moves.observe(gallery, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["style", "class"],
      });
    }

    return () => {
      cancelAnimationFrame(frame);
      resizes.disconnect();
      moves.disconnect();
    };
  }, []);

  // The pen follows the reader: it draws down to the bottom of the screen
  useLayoutEffect(() => {
    const group = restRef.current;
    const page = topRef.current?.parentElement;
    if (!group || !page || line.pieces.length === 0) return;

    const state = pen.current;
    const paths = Array.from(group.querySelectorAll("path"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const show = () => {
      let before = 0;
      line.pieces.forEach((piece, i) => {
        const visible = Math.min(piece.length, Math.max(0, state.drawn - before));
        const style = paths[i].style;
        style.visibility = visible > 0 ? "visible" : "hidden";
        style.strokeDasharray =
          visible >= piece.length ? "none" : `${visible} ${piece.length + 20}`;
        before += piece.length;
      });
    };

    const target = () => {
      const bottom = window.innerHeight - page.getBoundingClientRect().top;
      if (still || bottom > page.offsetHeight - 60) return state.total;
      const limit = bottom - window.innerHeight * 0.14;
      let low = 0;
      let high = state.heights.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (state.heights[middle] <= limit) low = middle + 1;
        else high = middle;
      }
      return low === 0 ? 0 : state.distances[low - 1];
    };

    if (state.restart) {
      state.drawn = 0;
      state.restart = false;
    } else if (state.width !== line.width) {
      // The window was resized: show the line directly, without drawing it again
      state.drawn = target();
    } else {
      // Small adjustment of the page: the pen goes on from where it was
      state.drawn = Math.min(state.drawn, state.total);
    }
    state.width = line.width;
    show();

    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const left = target() - state.drawn;
      if (left <= 0) {
        frame = 0;
        last = 0;
        return;
      }
      const speed = still ? Infinity : Math.max(1000, left * 1.2);
      state.drawn += Math.min(left, speed * seconds);
      show();
      frame = requestAnimationFrame(step);
    };
    const follow = () => {
      // Let the top of the page finish first, unless the reader moves on
      const topIsDone = performance.now() > topDoneAt.current;
      if (!frame && (topIsDone || window.scrollY > 60 || still)) {
        frame = requestAnimationFrame(step);
      }
    };

    follow();
    const wait = window.setTimeout(
      follow,
      Math.max(0, topDoneAt.current - performance.now()) + 20
    );
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(wait);
      window.removeEventListener("scroll", follow);
    };
  }, [line]);

  return (
    <>
      <svg
        ref={topRef}
        className="thread-line"
        width={line.width}
        height={line.split}
        aria-hidden="true"
      >
        {line.top && <path className="thread-top" d={line.top} pathLength={1} />}
      </svg>
      <svg
        className="thread-line"
        width={line.width}
        height={line.height}
        aria-hidden="true"
      >
        <g ref={restRef} className="thread-rest">
          {line.pieces.map((piece, i) => (
            <path key={i} d={piece.d} pathLength={piece.length} />
          ))}
        </g>
      </svg>
    </>
  );
}
