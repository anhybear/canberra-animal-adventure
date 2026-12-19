import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import type { TownId } from "../render/regions";

const { clamp, damp, smoothstep } = MathUtils;
const ground = 1.34; // Fuselage centre with the wheels on the runway.
// A sightseeing circuit per airport. All use six rings for the shared pilot score.
const routes: Record<TownId, Vector3[]> = {
  canberra: [
    new Vector3(29, 18, 40), new Vector3(-13, 22, 32), new Vector3(-42, 19, 1),
    new Vector3(-26, 17, -31), new Vector3(13, 23, -38), new Vector3(36, 20, -8),
  ],
  sydney: [
    new Vector3(24, 22, 30), new Vector3(-6, 24, 11), new Vector3(-35, 20, -4),
    new Vector3(-23, 22, -35), new Vector3(11, 18, -26), new Vector3(32, 20, -4),
  ],
  snowy: [
    new Vector3(26, 19, 31), new Vector3(-6, 22, 43), new Vector3(-43, 26, 20),
    new Vector3(-42, 30, -18), new Vector3(-14, 28, -43), new Vector3(19, 20, -24),
  ],
  outback: [
    new Vector3(18, 18, 40), new Vector3(-21, 18, 26), new Vector3(-48, 22, 4),
    new Vector3(-33, 19, -28), new Vector3(-1, 23, -42), new Vector3(26, 17, -15),
  ],
};
export const ringCount = routes.canberra.length;
type Phase = "ready" | "takeoff" | "cruise" | "flying" | "return" | "approach" | "rollout" | "parked";

export class Flight {
  position = new Vector3(53, ground, -30);
  phase: Phase = "ready";
  speed = 0;
  yaw = 0; // The aircraft faces +Z. A turn to the pilot's right decreases yaw.
  pitch = 0;
  bank = 0;
  gear = 1;
  rings = 0;
  cockpit = true;
  assist = true;
  returning = false;
  private time = 0;
  private join = new Vector3(24, 18, -51);
  private leg?: CatmullRomCurve3;
  private tangent = new Vector3();
  private cabin = false;

  constructor(private walkIn = false, readonly from: TownId = "canberra", readonly to: TownId = from) {}

  get travelling() { return this.from !== this.to; }
  get crossing() { return this.phase === "cruise" && this.time >= 2.65; }
  get clouds() {
    if (this.phase !== "cruise") return 0;
    return smoothstep(this.time, 0, 2.1) * (1 - smoothstep(this.time, 3.2, 5.3));
  }

  get aisle() {
    if (this.phase !== "ready" && this.phase !== "parked") return 0;
    if (this.cabin) return 1;
    return this.walkIn && this.phase === "ready" ? 1 - smoothstep(this.time, 0.45, 3.05) : 0;
  }

  changeSeat() {
    this.cabin = this.aisle === 0;
    this.walkIn = false;
  }

  get altitude() { return this.position.y - ground; }
  get target() { return this.phase === "flying" ? routes[this.to][this.rings] : undefined; }
  get bearing() {
    if (!this.target) return 0;
    return this.yaw - Math.atan2(this.target.x - this.position.x, this.target.z - this.position.z);
  }

  command() {
    if (this.phase === "ready") {
      this.cabin = false;
      this.enter("takeoff");
    }
    else if (this.phase === "flying") {
      this.enter("return");
      // Give the final right turn enough room when approaching from the east.
      if (this.position.x > 20 && this.position.z < -8) this.join.set(0, 20, -32);
    }
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.time = 0;
  }

  step(dt: number, horizontal: number, vertical: number) {
    this.time += dt;
    const p = this.position, t = this.time;
    if (this.phase === "ready" || this.phase === "parked") return;

    if (this.phase === "takeoff") {
      this.speed = Math.min(10, t * 2.35);
      this.pitch = 0.31 * smoothstep(t, 3, 5) * (1 - smoothstep(t, 6.3, 8.4));
      this.gear = 1 - smoothstep(t, 5, 7);
      this.bank = 0.32 * smoothstep(t, 6.1, 7.6);
      this.yaw -= this.bank * 1.55 * dt;
      p.y = ground + 0.6 * Math.sin(this.pitch) + 16.5 * smoothstep(t, 3.8, 8.4);
      if (t >= 8.4) this.enter(this.travelling ? "cruise" : "flying");
    } else if (this.phase === "cruise") {
      // Climb through a cloud bank, then descend on the new airport's downwind leg.
      // The handoff takes place under opaque cloud cover in both camera views.
      this.bank = damp(this.bank, 0, 2.3, dt);
      this.yaw -= this.bank * 1.55 * dt;
      this.pitch = 0.21 * Math.sin(t * Math.PI / 2.65);
      p.y = ground + 16.5 + 6 * Math.sin(Math.PI * t / 5.3) ** 2;
      if (t >= 2.65 && t - dt < 2.65) {
        p.x = 70;
        p.z = 18;
      }
      if (t >= 5.3) this.enter("flying");
    } else if (this.phase === "flying" || this.phase === "return") {
      const home = this.phase === "return";
      const radius = Math.hypot(p.x, p.z);
      if (radius > 68) this.returning = true;
      if (radius < 58 || home) this.returning = false;
      const goal = home ? this.join : this.returning ? center : this.target;
      const assisted = home || this.returning || (goal && this.assist && Math.abs(horizontal) < 0.05);
      let bank = horizontal * 0.58;
      if (assisted && goal) {
        const error = this.yaw - Math.atan2(goal.x - p.x, goal.z - p.z);
        bank = clamp(Math.atan2(Math.sin(error), Math.cos(error)) * 1.24, -0.55, 0.55);
      }
      this.bank = damp(this.bank, bank, 4.1, dt);
      this.yaw -= this.bank * 1.78 * dt;
      this.speed = damp(this.speed, 10.6 - Math.abs(this.bank) * 9, 3.6, dt);
      const guided = (home || (goal && this.assist && Math.abs(vertical) < 0.05)) && goal;
      const climbRate = guided ? clamp((guided.y - p.y) * 1.25, -4.8, 4.8) : vertical * 5.5;
      const height = clamp(p.y + climbRate * dt, 16.8, 33);
      this.pitch = damp(this.pitch, clamp((height - p.y) / dt * 0.066, -0.29, 0.29), 3.8, dt);
      p.y = height;
      if (!home && this.target && this.target.distanceTo(p) < 5.9) {
        this.rings++;
        if (this.travelling && this.assist && !this.target) this.command();
      }
      if (home && p.distanceTo(this.join) < 5.5) {
        if (this.join.x === 0) this.join.set(24, 18, -51);
        else {
          this.leg = new CatmullRomCurve3([
            p.clone(), p.clone().add(new Vector3(Math.sin(this.yaw) * 7, -0.6, Math.cos(this.yaw) * 7)),
            new Vector3(39, 15.4, -64), new Vector3(49, 13.5, -62), new Vector3(53, 11.9, -53),
            new Vector3(53, 6.3, -34), new Vector3(53, 2, -18), new Vector3(53, ground, -12),
          ]);
          this.enter("approach");
          return;
        }
      }
    } else if (this.phase === "approach") {
      const path = this.leg!;
      const u = Math.min(1, t * 7.5 / path.getLength());
      path.getPointAt(u, p);
      path.getTangentAt(u, this.tangent);
      const angle = Math.atan2(this.tangent.x, this.tangent.z);
      const turn = Math.atan2(Math.sin(this.yaw - angle), Math.cos(this.yaw - angle));
      this.yaw = angle;
      this.bank = damp(this.bank, clamp(turn * 0.53 / dt, -0.48, 0.48), 4, dt);
      this.pitch = damp(this.pitch, this.tangent.y * 0.55 + 0.14 * smoothstep(u, 0.86, 1), 4, dt);
      this.gear = smoothstep(u, 0.24, 0.56);
      this.speed = 7.5;
      if (u === 1) this.enter("rollout");
      return;
    } else {
      this.pitch = damp(this.pitch, 0, 2.7, dt);
      this.yaw = this.bank = 0;
      this.speed = Math.max(0, 7.5 - t * 1.25);
      if (this.speed === 0) this.enter("parked");
    }
    p.x += Math.sin(this.yaw) * this.speed * dt;
    p.z += Math.cos(this.yaw) * this.speed * dt;
  }
}
const center = new Vector3(0, 21, 0);
