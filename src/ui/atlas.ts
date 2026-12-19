import type { Town } from "../render/towns";
import type { TownId } from "../render/regions";
import { icon } from "./art";

const maps: Record<TownId, string> = {
  canberra: `<path fill="#b2d884" d="M-62-60H62V60H-62Z"/>
    <path fill="#90c276" d="M-62-45Q-21-8-30 2T-61 56M10-60Q-4-29 28-23T48 35L62 57V-60ZM-62 9Q-37 27-11 16T33 58H-62Z"/>
    <path fill="#72cae3" d="M-42-1Q-37-9-15-5T21-6Q49-3 34 3T1 5Q-38 9-42-1Z"/>
    <path fill="none" stroke="#f8ecd0" stroke-width="2.4" d="M0-30V33M-32-20H37M-25-24V25M-33 16H35M28-23V25M28-12H42"/>`,
  sydney: `<path fill="#a4cf8a" d="M-62-60H62V60H-62Z"/>
    <path fill="#72c9e8" d="M-62-43L-25-46L-8-53L3-59L15-55L27-62H44V-16L36-10L27-12L23-25L18-30H11L8-13L5-5H-11L-19-9L-62-14Z"/>
    <path fill="#d7d5bb" d="M-50 14H10L34 30V60H-50Z"/>
    <path stroke="#fcf4d5" stroke-width="2" fill="none" d="M-50 14H20L33 2L44-8M-48 24H35M-35 5V56M13-10V50M-15 0V55M-25-53V14M-41 4H0L17-13M-7-5V-11M-2-5V-11M3-5V-11"/>
    <path stroke="#467286" stroke-width="3" d="M-25-46V-10"/>`,
  snowy: `<path fill="#b7d3e3" d="M-62-60H62V60H-62Z"/>
    <path fill="#e9f6fb" d="M-60-26L-29-54L-16-38L-3-48L13-31L28-46L60-17V60H-60Z"/>
    <path fill="#cedfe9" d="M-60 0L-43-30L-29-1L-16-10L5 13L25-20L60 8V60H-60Z"/>
    <path fill="none" stroke="#fff" stroke-width="6" d="M-23-35Q13-19-12 6T15 30M-23-35Q-45-3-25 15T-3 54"/>
    <path fill="none" stroke="#7399ab" stroke-width="1.2" stroke-dasharray="2 2" d="M-23-34L-12 6M16 30L42-12"/>`,
  outback: `<path fill="#efbc76" d="M-62-60H62V60H-62Z"/>
    <path fill="#d78449" d="M-62-60H40L24-39L19-30L9-31L-8-41L-27-32L-36-12L-62-1ZM-62 37L-29 33L-21 49L3 45L42 60H-62Z"/>
    <path fill="#ae5932" d="M-41-60L-47-27L-27-46L-11-54L21-44L14-60Z"/>
    <path fill="none" stroke="#fae1ae" stroke-width="3.5" d="M-8-39Q-22-16-1 1T-4 51M-35-14Q-18-37 11-26T28 15Q-2 47-27 24T-35-14Z"/>
    <path stroke="#74665d" stroke-width="1.8" fill="none" d="M-35-14Q-18-37 11-26T28 15Q-2 47-27 24T-35-14ZM19-10L44-12"/>`,
};

export const mapX = (x: number) => 100 * (x + 60) / 120 + "%";
export const mapZ = (z: number) => 100 * (z + 52) / 108 + "%";

// Spread nearby pins on small maps; the dotted line ends at the actual location.
const pins: Record<string, [number, number, string?]> = {
  "sydney-bridge": [-32, -28, "Bridge"], "sydney-opera": [6, -32],
  "sydney-rocks": [-41, 13], "sydney-quay": [-9, 17],
  "sydney-gardens": [28, 20, "Gardens"], "sydney-airport": [41, -22],
  "snowy-main-range": [-8, -33], "snowy-granite": [-39, -20],
  "snowy-snow-gums": [-40, 15], "snowy-chairlift": [-8, 5],
  "snowy-village": [17, 30], "snowy-airport": [41, -17],
  "outback-roadhouse": [17, 5], "outback-airport": [41, -22],
};

export function townMap(town: Town) {
  const places = town.landmarks.map(l => {
    const [x, , z] = l.position;
    const [px, pz, label] = pins[l.id] ?? [x, z];
    return { l, x, z, px, pz, label: label ?? l.shortName };
  });
  return `<svg viewBox="-60 -52 120 108" preserveAspectRatio="none" aria-hidden="true">
    ${maps[town.id]}
    <path stroke="#648482" stroke-width="4" d="M53-37V26"/><path stroke="white" stroke-width=".5" stroke-dasharray="2 2" d="M53-36V25"/>
    ${places.map(({x,z,px,pz}) => px === x && pz === z ? "" :
      `<path d="M${x} ${z}L${px} ${pz}" stroke="#225b5a" stroke-width=".7" stroke-dasharray="1.2 1.2"/><circle cx="${x}" cy="${z}" r="1" fill="#225b5a"/>`).join("")}
  </svg>
  <span class="you" data-you>${icon("paw")}</span>
  ${places.map(({l,px,pz,label}) => `<button data-place="${l.id}" aria-label="Guide me to ${l.name}" style="left:${mapX(px)};top:${mapZ(pz)}">
    <span>${icon(l === town.airport ? "plane" : "star")}</span><b>${label}</b></button>`).join("")}`;
}
