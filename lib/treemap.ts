// A squarified treemap (Bruls, Huizing and van Wijk): tiles as close to square
// as possible, biggest first, filling a width × height box. Pure, so it's easy
// to test; components/charts/treemap.tsx draws it.

export type Tile<T> = { item: T; x: number; y: number; width: number; height: number };

const worst = (row: number[], side: number) => {
  const sum = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
};

export function treemap<T>(items: T[], value: (item: T) => number, width: number, height: number): Tile<T>[] {
  const entries = items.map((item) => ({ item, value: value(item) })).filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  if (total === 0) return [];
  // Values as areas of the box.
  const scaleArea = (width * height) / total;
  const queue = entries.map((entry) => ({ item: entry.item, area: entry.value * scaleArea }));
  const tiles: Tile<T>[] = [];
  let box = { x: 0, y: 0, width, height };

  while (queue.length > 0) {
    const side = Math.min(box.width, box.height);
    const row = [queue.shift()!];
    while (queue.length > 0 && worst([...row, queue[0]].map((r) => r.area), side) <= worst(row.map((r) => r.area), side)) row.push(queue.shift()!);
    const rowArea = row.reduce((sum, r) => sum + r.area, 0);
    if (box.width >= box.height) {
      // A column on the left.
      const columnWidth = rowArea / box.height;
      let y = box.y;
      for (const r of row) {
        const h = r.area / columnWidth;
        tiles.push({ item: r.item, x: box.x, y, width: columnWidth, height: h });
        y += h;
      }
      box = { x: box.x + columnWidth, y: box.y, width: box.width - columnWidth, height: box.height };
    } else {
      // A row along the top.
      const rowHeight = rowArea / box.width;
      let x = box.x;
      for (const r of row) {
        const w = r.area / rowHeight;
        tiles.push({ item: r.item, x, y: box.y, width: w, height: rowHeight });
        x += w;
      }
      box = { x: box.x, y: box.y + rowHeight, width: box.width, height: box.height - rowHeight };
    }
  }
  return tiles;
}
