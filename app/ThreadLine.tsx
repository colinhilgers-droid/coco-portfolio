"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number; cx: number; cy: number };
// One loop of the braid: where it ends, and how far the line moves away
type Lobe = { end: Point; height: number };

const n = (value: number) => value.toFixed(1);

// Smoothest curve through all the points (natural cubic spline): direction and
// curvature never jump, so the line has no visible angle.
function smoothCurve(points: Point[]): string[] {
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
    return `C${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(xs[i + 1])} ${n(ys[i + 1])}`;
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

export default function ThreadLine() {
  const topRef = useRef<SVGSVGElement>(null);
  const [line, setLine] = useState({ top: "", rest: "", width: 0, split: 0, height: 0 });

  useEffect(() => {
    const page = topRef.current?.parentElement;
    if (!page) return;

    const find = (selector: string) => page.querySelector<HTMLElement>(selector);
    const all = (selector: string) =>
      Array.from(page.querySelectorAll<HTMLElement>(selector));

    const draw = () => {
      const logo = find(".logo");
      const links = all(".nav-links a");
      const hero = find(".hero");
      const title = find(".hero h1");
      const intro = find(".hero-intro");
      const discover = find(".hero-text a");
      if (!logo || !links.length || !hero || !title || !intro || !discover) return;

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

      // 1. Around the logo and the menu
      const start = { x: margin - (isPhone ? 14 : 36), y };
      const afterLogo = { x: logoBox.right + (isPhone ? 24 : 58), y };
      const beforeMenu = { x: linkBoxes[0].left - (isPhone ? 24 : 36), y };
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
      points.push(
        ...braid(start, [
          { end: afterLogo, height: isPhone ? 23 : 35 },
          ...between(afterLogo, beforeMenu, isPhone ? 130 : 290, isPhone ? 14 : 34),
          ...menu,
        ])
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

        // Back to the left between the heading and the first photos
        const gap = (headingBox.bottom + gridBox.top) / 2;
        points.push({ x: width * 0.62, y: gap - 4 }, { x: width * 0.36, y: gap + 2 });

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

        let previousY = gap;
        let enter = inside;
        let goRight = true;
        rows.forEach((row) => {
          row.sort((a, b) => (goRight ? a.left - b.left : b.left - a.left));
          // Arrive under the first title, so that its letters are never crossed
          const ring = ((row[0].bottom - row[0].top) / 2 + padY) * 0.95;
          points.push(
            ...swing(
              !goRight,
              previousY,
              goRight ? row[0].cy + ring : row[0].cy + ring * 0.6,
              enter,
              goRight ? -4 : inside
            )
          );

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
            points.push(
              ...(goRight
                ? circle(caption, padX, padY, 108, 108 - 400)
                : circle(caption, padX, padY, 70, 70 + 400))
            );
          });

          const end = row[row.length - 1];
          previousY = end.cy + ((end.bottom - end.top) / 2 + padY) * 1.08;
          // Keep moving in the same direction after the last circle of the row
          const exitX = end.cx - ((end.right - end.left) / 2 + padX) * 0.42;
          enter = goRight ? inside : Math.min(inside, exitX - edge - 12);
          goRight = !goRight;
        });

        // 4. Down to the contact link
        if (about && footerLink) {
          const aboutBox = box(about);
          const linkBox = box(footerLink);
          const wasRight = !goRight;
          if (wasRight) {
            const turnY = aboutBox.top - (isPhone ? 22 : 40);
            points.push(...swing(true, previousY, turnY, inside, inside));
            previousY = turnY;
          }
          if (linkBox.left < width * 0.4) {
            // Phones: the link is on the left, go straight down to it
            const ring = ((linkBox.bottom - linkBox.top) / 2 + 12) * 0.95;
            points.push(
              ...swing(false, previousY, linkBox.cy + ring, enter, -4),
              ...circle(linkBox, 15, 12, 108, 108 - 345)
            );
          } else {
            points.push(
              ...swing(false, previousY, aboutBox.bottom - 50, enter, edge * 0.9),
              { x: width * 0.55, y: aboutBox.bottom - 78 },
              ...circle(linkBox, 26, 18, 275, 275 + 345)
            );
          }
        }
      }

      const curves = smoothCurve(points);
      const from = points[splitIndex];
      const next = {
        top: `M${n(points[0].x)} ${n(points[0].y)} ${curves.slice(0, splitIndex).join(" ")}`,
        rest: `M${n(from.x)} ${n(from.y)} ${curves.slice(splitIndex).join(" ")}`,
        width,
        split: Math.ceil(heroBottom),
        height: Math.floor(origin.height),
      };
      setLine((current) =>
        current.top === next.top && current.rest === next.rest ? current : next
      );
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
    const moves = new MutationObserver(schedule);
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
        {line.rest && <path className="thread-rest" d={line.rest} />}
      </svg>
    </>
  );
}
