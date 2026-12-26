// The cast: twelve animals, each in a brass medallion. Two pictures apiece: one with eyes open, and one that covers
// only the eyes, for blinking and for sleeping through a folded hand. They are modelled and rendered by the scripts in art/.
const CAST = ['badger', 'tortoise', 'cat', 'hare', 'owl', 'mole', 'walrus', 'bear', 'fox', 'frog', 'Highland cow', 'hedgehog'];
const at = i => CAST[((i | 0) % CAST.length + CAST.length) % CAST.length], file = n => 'img/' + n.split(' ').pop();
export const FACES = CAST.length, animal = at;
export function face(i) {
  const f = file(at(i)), t = 4 + Math.random() * 4;       // everyone blinks to their own rhythm
  return `<span class="av" style="--t:${t.toFixed(2)}s;--d:-${(Math.random() * t).toFixed(2)}s"><img src="${f}.webp" alt="" draggable="false"><img class="lid" src="${f}-shut.webp" alt="" draggable="false"></span>`;
}
export function preload() { for (const n of CAST) for (const s of ['', '-shut']) new Image().src = file(n) + s + '.webp'; }
