export const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

export function evaluate(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line, draw: false };
    }
  }
  return { winner: null, line: null, draw: board.every(Boolean) };
}

export function chooseEasyMove(board) {
  const available = board.map((value, index) => value ? null : index).filter(v => v !== null);
  return available.length ? available[Math.floor(Math.random() * available.length)] : null;
}
