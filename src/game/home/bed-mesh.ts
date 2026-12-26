import { FurnitureMesh } from "./furniture-mesh.ts";
export type { Point } from "./furniture-mesh.ts";

export type BedBuilder = (m: BedMesh) => void;

export class BedMesh extends FurnitureMesh {
  readonly top: number;
  constructor(top: number) {
    super();
    this.top = top;
  }
}
