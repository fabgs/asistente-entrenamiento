import { rowsThatFit } from '../shareLayout';

describe('rowsThatFit', () => {
  // The square image of the user's workout (1.8.7): rows of 19.2, the line «+N más» of 13.9.
  const ROW = 19.2;
  const MORE = 13.9;

  it('draws every row when they all fit', () => {
    expect(rowsThatFit(174, ROW, MORE, 7)).toBe(7);
    expect(rowsThatFit(174, ROW, MORE, 9)).toBe(9);
    expect(rowsThatFit(174, ROW, MORE, 1)).toBe(1);
  });

  it('leaves room for the line that says how many stay out', () => {
    // Ten do not fit: nine would, but then «+1 más» would not.
    expect(rowsThatFit(174, ROW, MORE, 10)).toBe(8);
    expect(rowsThatFit(174, ROW, MORE, 30)).toBe(8);
  });

  it('takes the room of that line from the rows', () => {
    // Room for exactly three rows and four to draw: two and «+2 más».
    expect(rowsThatFit(3 * ROW, ROW, MORE, 4)).toBe(2);
    // A line that takes no room: three and «+1 más», never the four.
    expect(rowsThatFit(3 * ROW, ROW, 0, 4)).toBe(3);
  });

  it('takes a row short by a fraction of a pixel', () => {
    expect(rowsThatFit(7 * ROW - 0.3, ROW, MORE, 7)).toBe(7);
    expect(rowsThatFit(7 * ROW - 2, ROW, MORE, 7)).toBe(6);
  });

  it('draws none without room or without rows', () => {
    expect(rowsThatFit(0, ROW, MORE, 7)).toBe(0);
    expect(rowsThatFit(10, ROW, MORE, 7)).toBe(0);
    expect(rowsThatFit(174, ROW, MORE, 0)).toBe(0);
    expect(rowsThatFit(174, 0, MORE, 7)).toBe(0);
  });
});
