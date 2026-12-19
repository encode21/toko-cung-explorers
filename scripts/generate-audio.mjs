// Generates BGM, ambience and vehicle SFX with ElevenLabs. Skips files that already exist so
// re-runs never spend credits twice. Usage: ELEVENLABS_API_KEY=... node scripts/generate-audio.mjs
import { mkdir, writeFile, access } from "node:fs/promises";
import { dirname } from "node:path";

const key = process.env.ELEVENLABS_API_KEY;
if (!key) throw new Error("ELEVENLABS_API_KEY is not set");
const out = new URL("../public/assets/audio/", import.meta.url);

const loop = (text, seconds) => ({ kind: "sfx", text, seconds, loop: true });
const once = (text, seconds) => ({ kind: "sfx", text, seconds, loop: false });
const music = (prompt, ms) => ({ kind: "music", prompt, ms });

// Engine layers are steady-rpm loops; the game crossfades and pitch-bends them by rpm.
const ENGINE = "Seamless loop, steady constant rpm, recorded from inside the cabin, no gear change, no acceleration, no music.";
export const ASSETS = {
  "engine/car-idle.mp3": loop(`Petrol sedan car engine idling smoothly at 800 rpm. ${ENGINE}`, 4),
  "engine/car-low.mp3": loop(`Petrol sedan car engine cruising at 2000 rpm under light throttle. ${ENGINE}`, 4),
  "engine/car-mid.mp3": loop(`Petrol sedan car engine pulling at 4000 rpm under throttle. ${ENGINE}`, 4),
  "engine/car-high.mp3": loop(`Petrol sedan car engine near redline at 6500 rpm, full throttle. ${ENGINE}`, 4),
  "engine/bike-idle.mp3": loop(`Small 125cc Asian motorcycle engine idling. ${ENGINE}`, 4),
  "engine/bike-low.mp3": loop(`Small 125cc Asian motorcycle engine at low rpm cruising. ${ENGINE}`, 4),
  "engine/bike-mid.mp3": loop(`Small 125cc Asian motorcycle engine at mid rpm under throttle. ${ENGINE}`, 4),
  "engine/bike-high.mp3": loop(`Small 125cc Asian motorcycle engine screaming at high rpm, full throttle. ${ENGINE}`, 4),
  "engine/truck-idle.mp3": loop(`Diesel delivery truck engine idling, deep rumble. ${ENGINE}`, 4),
  "engine/truck-low.mp3": loop(`Diesel delivery truck engine at low rpm under load. ${ENGINE}`, 4),
  "engine/truck-high.mp3": loop(`Diesel delivery truck engine at high rpm, strong turbo whine. ${ENGINE}`, 4),
  "engine/shift-car.mp3": once("Single soft dry manual car gearbox click, immediate attack, very short decay, no throttle blip, no engine roar, no repeated clunks.", 0.5),
  "engine/shift-bike.mp3": once("Single quick motorcycle gear shift click with brief throttle blip, short.", 0.6),
  "engine/road-wind.mp3": loop("Seamless loop of tyre road noise and wind rush heard inside a car driving fast on asphalt highway, no engine.", 5),
  "ambience/city-day.mp3": loop("Seamless loop of a busy Jakarta city street in the daytime: distant traffic, motorbikes passing, occasional soft horns, crowd murmur, no music, no speech.", 22),
  "ambience/city-night.mp3": loop("Seamless loop of distant sparse road traffic in central Jakarta late at night, soft low urban hum and faint tyre noise far away, quiet and subdued, no crickets, no insects, no birds, no horns, no crowd, no music, no speech.", 22),
  "ambience/park-birds.mp3": loop("Seamless loop of a tropical city park in the morning: birdsong, leaves rustling, distant traffic, no music, no speech.", 22),
  // The shipped file is a CC0 recording (see ambience/LICENSE.md); move it away first to replace it.
  "ambience/lrt-cabin.mp3": loop("Seamless loop recorded inside a modern electric light rail train carriage at steady cruising speed: smooth low wheel rumble on elevated track, soft electric motor hum, gentle air conditioning hiss, faint rail joints, no announcements, no horns, no speech, no music.", 18),
  "music/bgm-day.mp3": music(
    "Warm, uplifting chill city-pop / lo-fi instrumental for a cozy life-simulation game set in modern Jakarta: soft electric piano, mellow guitar, light funky bass, gentle drums, optimistic and inspiring, loopable, no vocals.",
    150000,
  ),
  "music/bgm-night.mp3": music(
    "Calm late-night instrumental for a cozy life-simulation game in a big Asian city: dreamy electric piano, soft pads, slow lo-fi beat, relaxed and reflective, loopable, no vocals.",
    150000,
  ),
};

async function exists(url) {
  return access(url).then(
    () => true,
    () => false,
  );
}

async function generate(asset) {
  const headers = { "xi-api-key": key, "Content-Type": "application/json" };
  const res =
    asset.kind === "music"
      ? await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128", {
          method: "POST",
          headers,
          body: JSON.stringify({ prompt: asset.prompt, music_length_ms: asset.ms, model_id: "music_v1" }),
        })
      : await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
          method: "POST",
          headers,
          body: JSON.stringify({
            text: asset.text,
            duration_seconds: asset.seconds,
            prompt_influence: 0.55,
            loop: asset.loop,
            model_id: "eleven_text_to_sound_v2",
          }),
        });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

const only = process.argv[2]; // optional prefix filter, e.g. "engine/"
for (const [path, asset] of Object.entries(ASSETS)) {
  if (only && !path.startsWith(only)) continue;
  const file = new URL(path, out);
  if (await exists(file)) {
    console.log(`skip ${path}`);
    continue;
  }
  await mkdir(dirname(file.pathname), { recursive: true });
  try {
    const audio = await generate(asset);
    await writeFile(file, audio);
    console.log(`ok   ${path} ${(audio.length / 1024).toFixed(0)} KB`);
  } catch (error) {
    console.log(`FAIL ${path}: ${error.message}`);
  }
}
