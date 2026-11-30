"use strict";

const strawberry = "strawberry";
const blueberry = "blueberry";
const other = flavor => flavor === strawberry ? blueberry : strawberry;
const names = { strawberry: "Strawberry Bailey", blueberry: "Blueberry Bailey" };
const lines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6],
  [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]
];

const board = document.querySelector("#board");
const status = document.querySelector("#status");
const modeButtons = {
  solo: document.querySelector("#solo"),
  duo: document.querySelector("#duo")
};
const flavorButtons = {
  strawberry: document.querySelector("#pick-strawberry"),
  blueberry: document.querySelector("#pick-blueberry")
};
const scores = { solo: emptyScores(), duo: emptyScores() };
const cells = [];
const biscuitFlights = new Set();
let mode = "solo";
let player = strawberry;
let turn = strawberry;
let grid = Array(9).fill(null);
let result = null;
let computerTimer;

function emptyScores() {
  return { strawberry: 0, blueberry: 0, draw: 0 };
}

function checkGrid(values) {
  for (const line of lines) {
    const [a, b, c] = line;
    if (values[a] && values[a] === values[b] && values[a] === values[c]) {
      return { winner: values[a], line };
    }
  }
  return values.every(Boolean) ? { winner: "draw", line: [] } : null;
}

function computerTurn() {
  return mode === "solo" && turn !== player && !result;
}

function update() {
  const locked = computerTurn() || Boolean(result);
  cells.forEach((cell, i) => {
    const piece = grid[i];
    const image = cell.firstElementChild;
    const src = "art/" + (piece ?? "plain") + ".webp";
    if (image.getAttribute("src") !== src) image.src = src;
    cell.setAttribute("aria-disabled", String(locked || Boolean(piece)));
    cell.setAttribute("aria-label", "Row " + (Math.floor(i / 3) + 1)
      + ", column " + (i % 3 + 1) + ": " + (piece ? names[piece] : "empty"));
    cell.classList.toggle("winner", Boolean(result?.line.includes(i)));
  });

  if (result?.winner === "draw") {
    status.textContent = "Draw! The biscuit tray is full.";
  } else if (result) {
    status.textContent = names[result.winner] + " wins!";
  } else if (computerTurn()) {
    status.textContent = names[turn] + " is choosing…";
  } else if (mode === "solo") {
    status.textContent = "Your turn, " + names[turn] + "!";
  } else {
    status.textContent = names[turn] + "’s turn.";
  }

  for (const name of Object.keys(modeButtons)) {
    modeButtons[name].setAttribute("aria-pressed", String(name === mode));
  }
  for (const flavor of [strawberry, blueberry]) {
    flavorButtons[flavor].setAttribute("aria-pressed", String(flavor === player));
    document.querySelector("#" + flavor + "-score").textContent = scores[mode][flavor];
  }
  document.querySelector("#flavors").hidden = mode === "duo";
  document.querySelector("#draw-score").textContent = scores[mode].draw;
}

function findImmediateMove(empty, flavor) {
  return empty.find(index => {
    const guess = grid.slice();
    guess[index] = flavor;
    return checkGrid(guess)?.winner === flavor;
  });
}

function chooseComputerMove() {
  const empty = grid.flatMap((value, index) => value === null ? [index] : []);
  const winningMove = findImmediateMove(empty, turn);
  if (winningMove !== undefined) return winningMove;
  const blockingMove = findImmediateMove(empty, player);
  if (blockingMove !== undefined) return blockingMove;
  const corners = empty.filter(index => [0, 2, 6, 8].includes(index));
  const choices = empty.includes(4) && Math.random() < 0.55 ? [4] : corners.length ? corners : empty;
  return choices[Math.floor(Math.random() * choices.length)];
}

function queueComputer() {
  if (!computerTurn()) return;
  computerTimer = setTimeout(() => {
    if (computerTurn()) play(chooseComputerMove());
  }, 440);
}

function unwrapBiscuit(flavor, index) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const packet = document.querySelector("#" + flavor + "-packet");
  const cell = cells[index];
  if (typeof packet.animate !== "function") return;
  const source = packet.getBoundingClientRect();
  const target = cell.firstElementChild.getBoundingClientRect();
  if (!source.width || !target.width) return;

  if (source.bottom < 0 || source.top > window.innerHeight) {
    cell.firstElementChild.animate(
      [{ transform: "scale(.75)" }, { transform: "scale(1)" }],
      { duration: 220, easing: "ease-out" }
    );
    return;
  }

  packet.animate(
    [{ transform: "rotate(0)" }, { transform: "translateY(-4px) rotate(-9deg)" }, { transform: "rotate(0)" }],
    { duration: 300, easing: "ease-out" }
  );

  const piece = document.createElement("img");
  piece.className = "flying-biscuit";
  piece.alt = "";
  piece.src = "art/" + flavor + ".webp";
  piece.style.left = target.left + "px";
  piece.style.top = target.top + "px";
  piece.style.width = target.width + "px";
  piece.style.height = target.height + "px";

  const dx = source.left + source.width / 2 - target.left - target.width / 2;
  const dy = source.top + source.height / 3 - target.top - target.height / 2;
  document.body.append(piece);
  cell.classList.add("in-flight");

  const flight = piece.animate([
    { transform: "translate(" + dx + "px," + dy + "px) scale(.35) rotate(-13deg)" },
    { transform: "translate(" + dx * .46 + "px," + (dy * .46 - 22) + "px) scale(.8) rotate(7deg)", offset: .53 },
    { transform: "translate(0,0) scale(1) rotate(0)" }
  ], { duration: 330, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });

  function cleanup() {
    piece.remove();
    cell.classList.remove("in-flight");
    biscuitFlights.delete(flight);
  }
  flight.onfinish = cleanup;
  flight.oncancel = cleanup;
  biscuitFlights.add(flight);
}

function play(index) {
  if (result || grid[index] !== null) return;
  const flavor = turn;
  grid[index] = flavor;
  result = checkGrid(grid);
  if (result) {
    scores[mode][result.winner]++;
  } else {
    turn = other(turn);
  }
  update();
  unwrapBiscuit(flavor, index);
  queueComputer();
}

function startRound() {
  clearTimeout(computerTimer);
  for (const flight of biscuitFlights) {
    flight.cancel();
    flight.oncancel();
    flight.oncancel = null;
  }
  grid = Array(9).fill(null);
  turn = strawberry;
  result = null;
  update();
  queueComputer();
}

for (let i = 0; i < 9; i++) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cell";
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  button.append(image);
  button.addEventListener("click", () => {
    if (!computerTurn()) play(i);
  });
  button.addEventListener("keydown", event => {
    const row = Math.floor(i / 3);
    const column = i % 3;
    const destination = {
      ArrowLeft: column > 0 ? i - 1 : i,
      ArrowRight: column < 2 ? i + 1 : i,
      ArrowUp: row > 0 ? i - 3 : i,
      ArrowDown: row < 2 ? i + 3 : i
    }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    cells[destination].focus();
  });
  cells.push(button);
  board.append(button);
}

for (const [name, button] of Object.entries(modeButtons)) {
  button.addEventListener("click", () => {
    if (mode === name) return;
    mode = name;
    startRound();
  });
}

for (const [flavor, button] of Object.entries(flavorButtons)) {
  button.addEventListener("click", () => {
    if (player === flavor) return;
    player = flavor;
    startRound();
  });
}

document.querySelector("#next").addEventListener("click", startRound);
document.querySelector("#clear").addEventListener("click", () => {
  scores[mode] = emptyScores();
  startRound();
});

startRound();
