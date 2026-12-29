/** @jsxImportSource @/game/jsx */
import { lazy } from "react";
import { CawangBase } from "./CawangBase";

const CalderaGate = lazy(async () => {
  const { loadBromo } = await import("../bromo/model");
  const [gate] = await Promise.all([import("./CalderaGate"), loadBromo()]);
  return gate;
});

export default function ArenaGate({ bromo }: { bromo: boolean }) {
  return bromo ? <CalderaGate /> : <CawangBase />;
}
