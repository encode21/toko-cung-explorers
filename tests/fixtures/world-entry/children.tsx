import React from "react";
export function GameCanvas() {
  window.gameMounts = (window.gameMounts ?? 0) + 1;
  return <div>Game canvas</div>;
}
export function GameUi() {
  return null;
}
export function WorldLobby() {
  return <h1>Lobby</h1>;
}
