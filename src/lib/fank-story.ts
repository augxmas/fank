/** One film, replayed across the two scroll chapters. */
export function storyState(progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  const chapterProgress = p < 0.6 ? p / 0.6 : (p - 0.6) / 0.4;
  const slide = p < 0.6 ? Math.min(3, Math.floor(chapterProgress * 4)) : 4 + Math.min(3, Math.floor(chapterProgress * 4));
  return { slide, filmProgress: chapterProgress };
}
export function filmTime(progress: number, duration: number) {
  return storyState(progress).filmProgress * Math.max(0, duration - 0.04);
}

/** Shared target for rail buttons and the next-slide hint. */
export function slidePosition(slide: number) {
  const index = Math.max(0, Math.min(7, slide));
  return index < 4 ? index * 0.15 + 0.002 : 0.602 + (index - 4) * 0.1;
}
