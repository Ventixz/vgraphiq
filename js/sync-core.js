// Pure rules for merging progress. The database applies the same ones in sync_progress().
export const empty = () => ({ done: {}, best: {}, quiz: {}, notes: {}, days: [] });
const ratio = (q) => q.right / q.total;
const pick = (now, old, better) => Object.fromEntries(Object.entries(now).filter(([k, v]) => !(k in old) || better(v, old[k])));

/** What `now` has that `old` lacks or has worse. This is all a browser ever sends. */
export const diff = (now, old) => ({
  done: pick(now.done, old.done, (a, b) => a < b),
  best: pick(now.best, old.best, (a, b) => a > b),
  quiz: pick(now.quiz, old.quiz, (a, b) => ratio(a) > ratio(b)),
  notes: pick(now.notes, old.notes, (a, b) => a !== b),
  days: now.days.filter((d) => !old.days.includes(d)),
});
export const isEmpty = (d) => !d.days.length && ["done", "best", "quiz", "notes"].every((k) => !Object.keys(d[k]).length);

/** `extra` on top of `into`: earliest completion, highest score, better quiz, newer note, every day. */
export function merge(into, extra) {
  const add = diff(extra, into);
  return {
    done: { ...into.done, ...add.done }, best: { ...into.best, ...add.best }, quiz: { ...into.quiz, ...add.quiz }, notes: { ...into.notes, ...add.notes },
    days: [...into.days, ...add.days].sort(),
  };
}
