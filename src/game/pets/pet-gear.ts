import type { Pieces } from "./pieces";

// The collar is centred on the neck joint.
export function collar(b: Pieces, y: number, z: number, r: number) {
  b.ring("#09a899", [0, y, z], r, 0.027, [1.254, 0, 0]);
  b.ball("#ffca49", [0, y - 0.085, z + r + 0.018], [0.042, 0.045, 0.029]);
}

// Coordinates relative to the rider’s hips.
export function saddle(b: Pieces, y = 0, z = 0) {
  b.box("#994539", [0, y - 0.103, z], [0.442, 0.136, 0.44], 0.052);
  b.box("#522f3b", [0, y - 0.047, z], [0.407, 0.093, 0.416], 0.043);
  for (const i of [-1, 1]) {
    b.box("#f9bf52", [i * 0.201, y - 0.118, z], [0.046, 0.076, 0.429], 0.021);
    b.ball("#ffcd55", [i * 0.21, y - 0.126, z + 0.179], [0.045, 0.05, 0.047]);
  }
}
