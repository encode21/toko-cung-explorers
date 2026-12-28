import {
  BAR,
  ISLANDS,
  LOBBY,
  SERIBU_DECKS,
  SUITE,
  SX,
  TACKLE_HUT,
  VILLAS,
} from "@/game/seribu/model";
import { drawShore, ovals } from "@/game/seribu/plan";

export function drawSeribu(ctx: CanvasRenderingContext2D) {
  ovals(ctx, ISLANDS, -10, "#a5e9d8");
  ovals(ctx, ISLANDS, -3, "#bdf6de");
  drawShore(ctx, true);
  ctx.fillStyle = "#c49a73";
  for (const { x, z, width, depth } of SERIBU_DECKS)
    ctx.fillRect(x - SX - width / 2, z - depth / 2, width, depth);
  function roof(x: number, z: number, w: number, h: number, yaw = 0) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-yaw);
    ctx.fillStyle = "#b46542";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "#ef9c57";
    ctx.fillRect(-w / 2, -h / 2, w, h / 2);
    ctx.restore();
  }
  roof(LOBBY.x, LOBBY.z, 20, 14, LOBBY.yaw);
  roof(BAR.x, BAR.z, 10, 7);
  roof(TACKLE_HUT.x, TACKLE_HUT.z, 7, 4);
  for (const v of VILLAS) {
    const span = v.deluxe ? SUITE.span : 9;
    roof(v.x, v.z, span, span);
  }
}
