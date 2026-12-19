import type { Node } from '../model/types.ts';
import { leaf, leaves, split } from './tree.ts';

/** Vorlagen als Kurzschrift: Zahl = Zelle mit Gewicht, r(…) nebeneinander, c(…) untereinander. */
export function parseTemplate(src: string): Node {
  let i = 0;
  const node = (): { node: Node; weight: number } => {
    const num = () => {
      const m = /^[\d.]+/.exec(src.slice(i));
      if (!m) return 1;
      i += m[0].length;
      return Number(m[0]);
    };
    const head = src[i];
    if (head === 'r' || head === 'c') {
      i++;
      const weight = num();
      i++; // (
      const kids = [node()];
      while (src[i] === ',') {
        i++;
        kids.push(node());
      }
      i++; // )
      return { weight, node: split(head === 'r' ? 'row' : 'col', kids.map((k) => k.node), kids.map((k) => k.weight)) };
    }
    return { weight: num(), node: leaf() };
  };
  return node().node;
}

const cells = (n: number) => Array(n).fill('1').join(',');
const line = (dir: 'r' | 'c', n: number, weight = 1) => (n === 1 ? `${weight}` : `${dir}${weight}(${cells(n)})`);
const stack = (outer: 'r' | 'c', counts: number[], weights: number[] = []) => {
  const inner = outer === 'r' ? 'c' : 'r';
  return `${outer}(${counts.map((n, i) => line(inner, n, weights[i] ?? 1)).join(',')})`;
};

/** Verteilt n möglichst gleich auf k Gruppen. */
const even = (n: number, k: number) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));

export function templatesFor(n: number): string[] {
  const list: string[] = [];
  if (n === 2) return ['r(1,1)', 'c(1,1)', 'r(2,1)', 'r(1,2)', 'c(2,1)', 'c(1,2)'];
  if (n === 3) {
    return ['r(1,1,1)', 'c(1,1,1)', 'r(1,c(1,1))', 'r(c(1,1),1)', 'c(1,r(1,1))', 'c(r(1,1),1)', 'r(2,c(1,1))', 'c2(r(1,1),1)', 'c(2,r(1,1))'];
  }
  const k = Math.max(2, Math.round(Math.sqrt(n)));
  for (const groups of [k, k + 1, k - 1]) {
    if (groups < 2 || groups > n) continue;
    const c = even(n, groups);
    list.push(stack('c', c), stack('r', c));
    if (n % groups) list.push(stack('c', [...c].reverse()), stack('r', [...c].reverse()));
  }
  // Ein großes Foto, der Rest in einer oder zwei Reihen daneben bzw. darunter
  const rest = n - 1;
  if (rest <= 5) {
    list.push(`c(2,${line('r', rest)})`, `r(2,${line('c', rest)})`, `c(${line('r', rest)},2)`, `r(${line('c', rest)},2)`);
  } else {
    const [a, b] = even(rest, 2) as [number, number];
    list.push(`c(${line('r', a)},2,${line('r', b)})`, `r(${line('c', a)},2,${line('c', b)})`, `c(3,${stack('c', [a, b])})`);
  }
  const side = Math.floor(rest / 2);
  if (side >= 1 && rest - side >= 2) list.push(`c(r3(3,${line('c', side)}),${line('r', rest - side)})`);
  list.push(stack('c', [1, ...even(n - 1, Math.max(1, k - 1))], [1.5]), stack('r', [1, ...even(n - 1, Math.max(1, k - 1))], [1.5]));
  return [...new Set(list)].filter((t) => leaves(parseTemplate(t)).length === n).slice(0, 12);
}
