import { useEffect, useRef, useState } from 'react';
import { filmTime } from '../lib/fank-story';
import desktop from '../assets/fank-teaser-desktop-frames.bin.asset.json';
import mobile from '../assets/fank-teaser-mobile-frames.bin.asset.json';

const FPS = 24;
/** Decoded frames kept in memory around the one on screen. */
const KEEP = 28;
const AHEAD = 6;
/** How tightly the film follows the scroll (1/s). Lower keeps it moving longer after each wheel notch, so separate notches join into one motion. */
const FOLLOW = 2;

/**
 * Draws the film frame that matches the scroll position onto a canvas.
 * The film ships as one bundle of still frames (count, offsets, WebP data), so any frame paints at once in either direction; a video element cannot seek fast enough for that.
 * Neighbouring frames are cross-faded, so the film stays fluid at any speed instead of stepping from still to still.
 */
export function useScrollFilm() {
  const container = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    const el = film.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const media = window.matchMedia('(max-width: 767px)');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let controller: AbortController | undefined;
    let disposed = false;
    let frame = 0;
    let glide = 0;
    let lastTick = 0;
    let shown = 0;
    let velocity = 0;
    let lastTarget = -1;
    let position = 0;
    let generation = 0;
    let bytes = new Uint8Array(0);
    let received = 0;
    let offsets: Uint32Array | null = null;
    let count = 0;
    let want = 0;
    let drawn = -1;
    let direction = 1;
    const cache = new Map<number, ImageBitmap>();
    const pending = new Set<number>();

    const paint = (at: number) => {
      const low = Math.floor(at);
      const mix = at - low;
      const under = cache.get(low);
      const over = mix > 0 ? cache.get(low + 1) : undefined;
      const base = under ?? over;
      if (!base) return false;
      if (el.width !== base.width || el.height !== base.height) { el.width = base.width; el.height = base.height; }
      ctx.globalAlpha = 1;
      ctx.drawImage(base, 0, 0);
      if (under && over) {
        ctx.globalAlpha = mix;
        ctx.drawImage(over, 0, 0);
        ctx.globalAlpha = 1;
      }
      drawn = at;
      el.dataset['frame'] = String(Math.round(at));
      el.dataset['position'] = at.toFixed(2);
      setReady(true);
      return true;
    };
    const trim = () => {
      while (cache.size > KEEP) {
        let far = -1;
        for (const key of cache.keys()) if (far < 0 || Math.abs(key - want) > Math.abs(far - want)) far = key;
        cache.get(far)?.close();
        cache.delete(far);
      }
    };
    const decode = (index: number) => {
      if (!offsets || index < 0 || index >= count || cache.has(index) || pending.has(index)) return;
      const start = offsets[index] ?? 0;
      const end = offsets[index + 1] ?? 0;
      if (end <= start || received < end) return;
      const current = generation;
      pending.add(index);
      createImageBitmap(new Blob([bytes.slice(start, end)], { type: 'image/webp' })).then(bitmap => {
        if (disposed || current !== generation) { bitmap.close(); return; }
        pending.delete(index);
        cache.set(index, bitmap);
        // Until the wanted frames are decoded, show the nearest one that is.
        if (index === Math.floor(position) || index === Math.ceil(position)) paint(position);
        else if (drawn < 0 || Math.abs(index - position) < Math.abs(drawn - position)) paint(index);
        trim();
      }, () => { if (current === generation) pending.delete(index); });
    };
    // Follow the scroll target like a damped spring: the film eases in, keeps moving after a wheel notch or swipe and eases out, so it reads as film rather than a burst between stills.
    const step = (now: number) => {
      glide = 0;
      if (!count) return;
      // Rest on a whole frame, never on a blend of two.
      const target = Math.round(filmTime(progressRef.current, count / FPS) * FPS) / FPS;
      const gap = target - shown;
      const elapsed = (lastTick ? Math.min(50, now - lastTick) : 16) / 1000;
      lastTick = now;
      // Only a target that itself leaps (chapter change, rail jump, replay, first paint) cuts straight there; a fast swipe moves the target gradually and must stay in motion however far the film lags.
      const leap = lastTarget < 0 || Math.abs(target - lastTarget) > 4.5;
      lastTarget = target;
      if (reduceMotion || leap) { shown = target; velocity = 0; }
      else {
        velocity += (FOLLOW * FOLLOW * gap - 2 * FOLLOW * velocity) * elapsed;
        shown += velocity * elapsed;
        if (Math.abs(target - shown) < 0.004 && Math.abs(velocity) < 0.05) { shown = target; velocity = 0; }
      }
      position = Math.max(0, Math.min(count - 1, shown * FPS));
      const next = Math.round(position);
      if (next !== want) direction = next > want ? 1 : -1;
      want = next;
      if (position !== drawn) paint(position);
      decode(Math.floor(position));
      decode(Math.ceil(position));
      // Decode about a quarter second ahead, so faster motion still finds its frames ready.
      const ahead = Math.min(20, Math.max(AHEAD, Math.ceil(Math.abs(velocity) * FPS / 4)));
      for (let i = 1; i <= ahead; i++) decode(want + i * direction);
      decode(want - direction);
      if (shown !== target) glide = requestAnimationFrame(step);
      else lastTick = 0;
    };
    const seek = () => { if (!glide) glide = requestAnimationFrame(step); };
    const update = () => {
      frame = 0;
      const section = container.current;
      if (!section) return;
      const travel = section.offsetHeight - window.innerHeight;
      const next = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / travel));
      progressRef.current = next;
      setProgress(next);
      seek();
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const readIndex = () => {
      if (offsets || received < 4) return;
      const view = new DataView(bytes.buffer, 0, received);
      const total = view.getUint32(0, true);
      const header = 4 + 4 * (total + 1);
      if (received < header) return;
      const table = new Uint32Array(total + 1);
      for (let i = 0; i <= total; i++) table[i] = view.getUint32(4 + 4 * i, true);
      offsets = table;
      count = total;
    };
    const release = () => {
      generation += 1;
      cache.forEach(bitmap => bitmap.close());
      cache.clear();
      pending.clear();
      bytes = new Uint8Array(0);
      received = 0;
      offsets = null;
      count = 0;
      drawn = -1;
      velocity = 0;
      lastTarget = -1;
    };
    const load = async () => {
      if (import.meta.env.VITE_NO_FILM === '1') return;
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      release();
      const current = generation;
      setReady(false);
      try {
        const response = await fetch(media.matches ? mobile.url : desktop.url, { signal });
        if (!response.ok || !response.body) throw new Error('Film unavailable');
        bytes = new Uint8Array(Number(response.headers.get('content-length')) || 1 << 23);
        const reader = response.body.getReader();
        // Frames become drawable as their bytes arrive, so the opening scenes show before the download ends.
        for (;;) {
          const { done, value } = await reader.read();
          if (done || disposed || current !== generation) break;
          if (received + value.length > bytes.length) {
            const grown = new Uint8Array(Math.max(bytes.length * 2, received + value.length));
            grown.set(bytes.subarray(0, received));
            bytes = grown;
          }
          bytes.set(value, received);
          received += value.length;
          readIndex();
          seek();
        }
      } catch {
        // The poster stays on screen when the film cannot be loaded.
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    media.addEventListener('change', load);
    void load();
    update();
    return () => {
      disposed = true;
      controller?.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(glide);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      media.removeEventListener('change', load);
      release();
    };
  }, []);
  const jumpTo = (position: number) => {
    const section = container.current;
    if (!section) return;
    const top = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: top + position * (section.offsetHeight - window.innerHeight), behavior: 'instant' });
  };
  return { container, film, progress, ready, hydrated, jumpTo };
}
