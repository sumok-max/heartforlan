const cells = Array.from(document.querySelectorAll('.cell'));
const statusText = document.getElementById('status');
const resetButton = document.getElementById('reset');
const newRoundButton = document.getElementById('new-round');
const scoreXEl = document.getElementById('score-x');
const scoreOEl = document.getElementById('score-o');
const scoreDrawEl = document.getElementById('score-draw');

let board = Array(9).fill('');
let currentPlayer = 'X';
let gameActive = true;
const scores = { X: 0, O: 0, draws: 0 };

const winningCombos = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function updateStatus(message) {
  statusText.textContent = message;
}

function setCellValue(index, value) {
  board[index] = value;
  cells[index].textContent = value;
  cells[index].disabled = true;
}

function highlightWinner(indices) {
  indices.forEach((i) => cells[i].classList.add('winner'));
}

function clearHighlights() {
  cells.forEach((cell) => cell.classList.remove('winner'));
}

function checkWinner() {
  for (const combo of winningCombos) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return combo;
    }
  }
  return null;
}

function handleWin(indices) {
  highlightWinner(indices);
  gameActive = false;
  const winner = board[indices[0]];
  scores[winner] += 1;
  updateScores();
  updateStatus(`Player ${winner} wins!`);
}

function handleDraw() {
  gameActive = false;
  scores.draws += 1;
  updateScores();
  updateStatus("It's a draw!");
}

function updateScores() {
  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
  scoreDrawEl.textContent = scores.draws;
}

function handleCellClick(event) {
  const index = Number(event.currentTarget.dataset.index);
  if (!gameActive || board[index]) {
    return;
  }

  setCellValue(index, currentPlayer);

  const winningCombo = checkWinner();
  if (winningCombo) {
    handleWin(winningCombo);
    return;
  }

  if (board.every((cell) => cell)) {
    handleDraw();
    return;
  }

  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  updateStatus(`Player ${currentPlayer}'s turn`);
}

function resetBoard() {
  board = Array(9).fill('');
  gameActive = true;
  currentPlayer = 'X';
  clearHighlights();
  cells.forEach((cell) => {
    cell.textContent = '';
    cell.disabled = false;
  });
  updateStatus(`Player ${currentPlayer}'s turn`);
}

function hardReset() {
  scores.X = 0;
  scores.O = 0;
  scores.draws = 0;
  updateScores();
  resetBoard();
}

cells.forEach((cell) => cell.addEventListener('click', handleCellClick));
resetButton.addEventListener('click', hardReset);
newRoundButton.addEventListener('click', resetBoard);

updateScores();
updateStatus(`Player ${currentPlayer}'s turn`);
