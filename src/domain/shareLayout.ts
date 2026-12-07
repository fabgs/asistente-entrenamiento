/**
 * How many rows of the image to share are drawn (the exercises of a workout, the sprints): as many
 * as fit in the room the image leaves them, and all of them when they fit. When some stay out, the
 * line that says so («+2 más») takes its own room from the rows.
 *
 * Until 1.8.7 it was a fixed number for each format (5 in the square one), whatever the room: a
 * workout of seven exercises said «+2 más» over a third of the image left empty (seen by the user).
 */
export function rowsThatFit(room: number, rowHeight: number, moreHeight: number, count: number): number {
  if (count <= 0 || rowHeight <= 0) return 0;
  // Sizes come from a layout in fractions of a pixel: a row short by a hair still fits.
  const slack = 0.5;
  if (count * rowHeight <= room + slack) return count;
  return Math.max(0, Math.min(count - 1, Math.floor((room - moreHeight + slack) / rowHeight)));
}
