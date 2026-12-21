import { gradient, heart, motif, rect, star, type Brush } from "./opening-parts";

function mosaic(c: Brush, flower: boolean) {
  const lead = "#282338";
  const colors = flower
    ? ["#31bcb9", "#72df96", "#fbe97c", "#65d4db", "#4e91c4", "#3dc596"]
    : ["#6971cd", "#3498dd", "#74d0fa", "#8e5ada", "#ff798a", "#49c5c4"];
  rect(c, 0, 0, 320, 320, lead);
  c.save();
  c.translate(160, 160);
  // Stagger the circular courses so each shard has its own cut.
  const count = 16,
    step = (Math.PI * 2) / count;
  function vertex(i: number, ring: number) {
    const t = step * (i + ring * 0.5);
    const radius = [22, 80, 123, 164, 245][ring]!;
    return [Math.cos(t) * radius, Math.sin(t) * radius].join(",");
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < count; i++) {
      const a = vertex(i, j),
        b = vertex(i + 1, j),
        d = vertex(i, j + 1),
        e = vertex(i + 1, j + 1);
      motif(c, `M${a}L${b}L${d}Z`, colors[(i + 2 * j) % 6]!, lead, 5);
      motif(c, `M${d}L${b}L${e}Z`, colors[(i * 3 + j) % 6]!, lead, 5);
    }
  if (flower) {
    for (let i = 0; i < 8; i++) {
      motif(
        c,
        "M0 0C-70 -42 -37 -121 0 -113C37 -121 70 -42 0 0Z",
        i % 2 ? "#ff7697" : "#f54971",
        lead,
        6,
      );
      motif(c, "M0 -24L-14 -74L0 -98L14 -74Z", "#ffbeb3", "#88345b", 3);
      c.rotate(Math.PI / 4);
    }
    c.beginPath();
    c.arc(0, 0, 33, 0, Math.PI * 2);
    c.fillStyle = "#ffdc4b";
    c.fill();
    c.strokeStyle = lead;
    c.lineWidth = 6;
    c.stroke();
  } else {
    star(c, 0, 0, 125, "#ffcf37", lead, 8);
    star(c, 0, 0, 79, "#fff28a", "#d76b1c", 4);
    star(c, 0, 0, 38, "#ffa72c", lead, 4);
  }
  c.restore();
}
export function paneArt(c: Brush, id: string) {
  const stained = id === "jendelapatri" || id === "jendelabintang";
  if (stained) mosaic(c, id === "jendelapatri");
  else if (id === "jendelalolipop") {
    rect(c, 0, 0, 320, 320, gradient(c, 320, ["#ffc769", "#e8904d"]));
    for (let i = -300; i <= 300; i += 60) {
      motif(c, `M${i} 0l320 320M${i} 320l320 -320`, "transparent", "#bc6732", 10);
      motif(c, `M${i} 0l320 320M${i} 320l320 -320`, "transparent", "#ffe2a5", 6);
    }
  } else {
    rect(c, 0, 0, 320, 320, gradient(c, 320, ["#619cc6", "#9fdaee", "#e4f5fa"]));
    if (id !== "jendelabening") {
      motif(
        c,
        "M0 74Q35 71 38 88Q60 51 90 91Q120 81 133 110H0ZM170 218Q193 196 216 206Q242 156 269 190Q287 177 320 197V229H170Z",
        "#f6fcfcaa",
      );
      motif(c, "M0 271Q120 242 190 286Q264 239 320 240V320H0Z", "#94c9c7");
      motif(c, "M0 295Q85 254 185 307Q270 268 320 293V320H0Z", "#76b5a9");
    }
    if (id === "jendelahati") {
      heart(c, 70, 90, 45, "#ff5275");
      heart(c, 122, 175, 35, "#ffca56");
      heart(c, 218, 103, 36, "#8ecf82");
      heart(c, 255, 226, 56, "#ff6caa");
    }
  }
  const shine = stained ? "#ffffff1f" : "#ffffff4a";
  motif(
    c,
    "M-32 155L120 0H194L-32 232ZM0 250L232 0H252L0 274ZM183 320L320 156V239L251 320Z",
    shine,
  );
  rect(c, 0, 0, 320, 18, gradient(c, 18, ["#31243d45", "#22223300"]));
}
