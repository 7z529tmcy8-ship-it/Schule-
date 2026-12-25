// Surf-Physik (vereinfachtes Wave-Energy-System), getrennt von der Schnee-/Sand-Physik in player.js.
//
// Grundidee: Die Oberfläche bewegt sich. Der Fahrer bekommt Energie, weil die Flanke ihn anhebt (die Welle läuft auf
// ihn zu) und weil das Wasser unter dem Kamm vorwärts strömt. Er verliert Energie durch Wasserwiderstand. Wer schräg
// auf der oberen Flanke bleibt („Trimmen“) und in Kurven die Kante nutzt („Carven“), baut Tempo auf und hält es; wer ins
// Tal fährt, wird langsamer, wird aber von der nächsten Flanke wieder aufgenommen (kein dauerhaftes Steckenbleiben).
//
// Alles läuft mit festem Zeitschritt (1/120 s) über advance(); die Bildrate ändert das Ergebnis nicht.
// Kontakt, Absprung und Landung rechnen mit der Geschwindigkeit RELATIV zur bewegten Wasseroberfläche.
import { steerHold } from './surf-hold.js';
const G = 9.81;
export const SURF = {
  step: 1 / 120,
  grip: 6.2,          // Seitenführung der Finne relativ zum Wasser (1/s)
  carve: 0.55,        // Anteil der seitlichen Bewegungsenergie, der beim Carven in Vorwärtsfahrt umgelenkt wird (Rest geht verloren)
  dragL: 0.05,        // linearer Wasserwiderstand (1/s)
  dragQ: 0.0065,      // quadratischer Wasserwiderstand (1/m)
  turn: 2.3,          // Lenkrate (rad/s) bei mittlerem Tempo
  pump: 8.0,          // Zusatzschub beim aktiven Carven in der Pocket (m/s² bei voller Lenkung und steiler Flanke)
  trim: 1.1,          // Trimmhilfe ohne Lenkeingabe (rad/s): Board dreht sanft auf die Linie, die die Flanke hält
  pocket: 0.32,       // Ziel-Lage auf der Flanke (Anteil der Flankenbreite unterhalb des Kamms)
  catchA: 3.2,        // Anpaddel-Hilfe (m/s²), wenn eine Flanke unter dem Fahrer ankommt und er zu langsam ist
  foamDrag: 1.4,      // Bremsen im Weißwasser (1/s bei voll gebrochen)
  airCarry: 1.6,      // wie stark die Welle einen von der Lippe abgesprungenen Fahrer in Laufrichtung mitnimmt (1/s)
  hardLand: 13,       // Aufprall relativ zur Oberfläche, ab dem man stürzt (m/s)
  lostT: 6,           // so lange ohne Welle (im Tal oder hinter dem Kamm), dann Hilfe: auf die nächste Welle setzen
};
const wrap = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export function createSurfer(F, opts = {}) {
  const C = { ...SURF, ...opts };
  const coast=F.coast, kite=opts.kite || null;
  const P = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, t: 0, acc: 0,
    ground: true, air: 0, spin: 0, flip: 0, spinVel: 0, flipVel: 0, steerS: 0, speed: 0, rel: 0,
    landDip: 0, crash: 0, crashSpin: [0, 0, 0], two: true, tuck: 0, brake: 0, skidVis: 0, side: 0, rail: null,
    nrm: [0, 1, 0], wave: null, xi: 0, part: 0, onFace: 0, lostT: 0, rideT: 0, events: [], maxRot: 0, trickIn: 0, sinceIn: 9,
  };
  const I = {}, g2 = [0, 0];
  if(kite) P.kite=kite.state;
  const holdMode=opts.holdMode===true&&!kite;
  if(holdMode){P.holdMode=true;P.rideDir=0;P.turnRate=0;}
  function surf(x, z, t) {
    F.info(x, z, t, I); F.grad(x, z, t, g2);
    const hx = g2[0], hz = g2[1], l = Math.hypot(hx, 1, hz);
    return { h: F.height(x, z, t), nx: -hx / l, ny: 1 / l, nz: -hz / l, hx, hz, ht: F.dhdt(x, z, t), U: F.waterU(x, z, t, I) };
  }

  /** ein fester Physikschritt */
  P.step = function (dt, inp) {
    const t = P.t;
    if (P.rideEnded) { P.t += dt; return; }
    const finish = coast && coast.distance(P.x,P.z) <= 120;
    P.shoreFinish=!!finish;
    if(kite) kite.step(P,inp,dt);
    if(finish && (P.ground || P.crash>0)) {
      shoreStep(dt,t,inp); P.t+=dt; P.speed=Math.hypot(P.vx,P.vy,P.vz); return;
    }
    if (P.crash > 0) { crashStep(dt, t); P.t += dt; return; }
    P.steerS += ((inp.steer ?? 0) - P.steerS) * Math.min(1, dt * 12);
    if (P.ground) waterStep(dt, inp, t); else airStep(dt, inp, t);
    P.t += dt;
    P.speed = Math.hypot(P.vx, P.vy, P.vz);
    if (P.landDip > 0) P.landDip = Math.max(0, P.landDip - dt * 1.8);
    // Welle verloren (lange im Tal oder hinter dem Kamm) -> auf die nächste gute Welle setzen
    if (P.crash <= 0 && !finish && !kite) { if (P.onFace < 0.15) P.lostT += dt; else P.lostT = 0; if (P.lostT > (holdMode ? 25 : C.lostT)) { P.lostT = 0; P.placeOnWave(); P.events.push({ t: 'newWave' }); } }
  };

  // Last 120 m: dissipating whitewater, no abrupt respawn or beach collision.
  function shoreStep(dt,t,inp) {
    const d=coast.distance(P.x,P.z), blend=clamp((120-d)/120);
    const coastSpeed=F.c * (1-.42*blend);
    const near=clamp(d/10); const target=1.2+(coastSpeed-1.2)*near;
    P.crash=0; P.ground=true; P.air=0; P.flip=0; P.spin=0;
    if(holdMode){const targetX=(inp.steer||0)*Math.min(5,d*.13)*(1-.68*blend);P.vx+=(targetX-P.vx)*(1-Math.exp(-dt*(1.9+blend)));P.steerS+=(.3*(inp.steer||0)-P.steerS)*(1-Math.exp(-dt*5));}
    else P.vx*=Math.exp(-dt*(.25+1.7*blend));
    P.vz+=(target-P.vz)*(1-Math.exp(-dt*(.75+blend)));
    const direction=Math.atan2(-P.vx,-Math.max(.5,P.vz)), dy=wrap(direction-P.yaw);
    P.yaw+=dy*(1-Math.exp(-dt*2));
    P.x+=P.vx*dt; P.z=Math.min(P.z+Math.max(0,P.vz)*dt,coast.shoreAt(P.x)-.25);
    const h=F.height(P.x,P.z,t+dt); P.vy=(h-P.y)/dt; P.y=h;
    F.grad(P.x,P.z,t+dt,g2); const inv=1/Math.hypot(g2[0],1,g2[1]); P.nrm=[-g2[0]*inv,inv,-g2[1]*inv];
    P.white=coast.wash(P.x,P.z); P.pump=0; P.onFace*=Math.exp(-dt*.8);
    if(coast.distance(P.x,P.z)<=1.5) {
      P.vx=P.vy=P.vz=0; P.rideEnded=true; P.events.push({t:'rideEnd',rideT:P.rideT});
    }
  }

  function waterStep(dt, inp, t) {
    const S = surf(P.x, P.z, t);
    P.nrm[0] = S.nx; P.nrm[1] = S.ny; P.nrm[2] = S.nz; P.wave = I.w; P.xi = I.xi; P.part = I.part;
    // auf der Flanke? (vor dem Kamm, nicht im flachen Tal)
    const face = I.w && I.xi > -1.5 && I.xi < I.Lf ? clamp(I.A / 0.8) * clamp(1 - I.xi / I.Lf + 0.15) : 0;
    P.onFace += (face - P.onFace) * Math.min(1, dt * 4);
    // Schwerkraft, dann Bewegung auf die (bewegte) Oberfläche begrenzen: Normalgeschwindigkeit relativ zur Fläche = 0
    P.vy -= G * dt;
    if(kite) {
      const k=kite.state;
      P.vx+=k.ax*dt; P.vy+=k.ay*dt; P.vz+=k.az*dt;
      // Upward cable impulse is measured in the wind model. A powered send
      // releases the water constraint, while normal wave takeoffs still work.
      if(k.launch && P.speed>3) {
        P.vy=Math.max(P.vy,S.ht+S.hx*P.vx+S.hz*P.vz+k.launchSpeed);
        takeoff(S); return;
      }
      if(k.unsafePull) { wipeout('Vom Kite abgehoben'); return; }
    }
    const vrn = P.vx * S.nx + P.vy * S.ny + P.vz * S.nz - S.ny * S.ht; P.vx -= vrn * S.nx; P.vy -= vrn * S.ny; P.vz -= vrn * S.nz;
    if(holdMode){
      const bf=I.w?I.bf:0;
      // kein Wipeout durchs Weißwasser: es bremst nur und schiebt Richtung Ufer (danach die nächste Welle nehmen)
      steerHold(P,F,I,S,C,dt,inp);
    }else{
    // relativ zum Wasser: Finne führt seitlich, Widerstand längs
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    let rx = P.vx, rz = P.vz - S.U;
    let vf = rx * fx + rz * fz, sx = rx - fx * vf, sz = rz - fz * vf;
    const side0 = Math.hypot(sx, sz), k = Math.exp(-C.grip * dt); sx *= k; sz *= k; P.side = side0;
    // Carven: ein Teil der seitlichen Bewegungsenergie geht in Vorwärtsfahrt über (Kante/Finne lenkt um) – nie mehr Energie als vorher
    const s1 = side0 * k; vf = Math.sign(vf || 1) * Math.sqrt(vf * vf + C.carve * (side0 * side0 - s1 * s1));
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), (C.dragL * Math.abs(vf) + C.dragQ * vf * vf) * dt);
    // Weißwasser (gebrochener Teil): bremst stark, kein Pumpen; tief im Weißwasser oben auf der Flanke reißt es den Fahrer mit (Wipeout); am Rand nur abprallen/bremsen
    const bf = I.w ? I.bf : 0; P.white = bf;
    if (bf > 0.05) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), C.foamDrag * bf * Math.abs(vf) * dt); if ((coast ? I.peel : bf) > 0.8 && I.xi > -1 && I.xi < 0.45 * I.Lf) { P.vx = fx * vf + sx; P.vz = fz * vf + sz + S.U; wipeout('Von der Lippe erwischt!'); return; } }
    // Wave-Energy: aktives Carven (Pumpen) in der steilen oberen Flanke holt zusätzliche Energie aus der Welle
    const steep = Math.hypot(S.hx, S.hz), pocketK = I.w ? clamp((I.part - 0.3) / 0.4) * clamp(I.A / 1.4) : 0;
    P.pump = C.pump * Math.abs(P.steerS) * clamp(steep / 0.45) * pocketK * (1 - bf); vf += Math.sign(vf || 1) * P.pump * dt;
    // Anpaddeln: Flanke kommt an, Fahrer ist langsamer als die Welle -> Schub in Laufrichtung (endet von selbst auf der Flanke)
    const behind = F.c - P.vz;
    if (I.w && I.xi > 0.2 * I.Lf && I.xi < I.Lf + 8 && behind > 1.5 && Math.abs(vf) < 9) { const a = C.catchA * clamp((behind - 1.5) / 4) * dt; rz += a; vf += a * fz; }
    P.vx = fx * vf + sx; P.vz = fz * vf + sz + S.U;
    P.vy = S.ht + S.hx * P.vx + S.hz * P.vz;
    P.rel = Math.hypot(P.vx, P.vz - S.U);
    // Lenken, ohne Eingabe sanft auf die Trimmlinie
    const sp = Math.hypot(P.vx, P.vz), rate = C.turn * (1.2 - Math.min(0.5, sp / 40));
    P.yaw -= P.steerS * rate * dt;
    if (Math.abs(inp.steer ?? 0) < 0.15 && I.w && face > 0.2) {
      const dir = Math.sign(P.vx || 1), want = P.pocketYaw(dir, I), d = wrap(want - P.yaw);
      P.yaw += Math.sign(d) * Math.min(Math.abs(d), C.trim * dt);
    }
    if(kite && Math.abs(inp.steer ?? 0)<.15 && (!I.w || face<=.2)) {
      const d=wrap(kite.course(P)-P.yaw); P.yaw+=Math.sign(d)*Math.min(Math.abs(d),C.trim*dt);
    }
    // rückwärts rutschen: Board dreht um
    if (vf < -2.5) { P.yaw = wrap(P.yaw + Math.PI); P.events.push({ t: 'switch' }); }
    }
    // bewegen und Kontakt prüfen (Oberfläche zum nächsten Zeitpunkt)
    const yPred = P.y + P.vy * dt; P.x += P.vx * dt; P.z += P.vz * dt;
    const h1 = F.height(P.x, P.z, t + dt);
    if (yPred - h1 > 0.8 * G * dt * dt + 0.004) { P.y = yPred; takeoff(S); return; }
    P.y = h1; P.rideT += face > 0.3 ? dt : 0;
  }
  /** Ausrichtung, die die Ziel-Lage auf der Flanke hält: weiter oben -> schräger nach unten, weiter unten -> waagerecht/hoch */
  P.pocketYaw = function (dir, Iw) {
    const want = C.pocket * Iw.Lf, err = clamp((Iw.xi - want) / (Iw.Lf * 0.5), -1, 1);
    // Winkel zur Kammrichtung: + = zum Tal (in +z), - = zum Kamm
    const behind = clamp((F.c - P.vz) / 4, -1, 1), ang = clamp(0.5 - 0.65 * err + 0.35 * behind, -0.5, 1.0);
    const hx = dir * Math.cos(ang), hz = Math.sin(ang);   // waagerechte Fahrtrichtung
    return Math.atan2(-hx, -hz);
  };
  function takeoff(S) {
    P.fromFace = P.onFace > 0.3; P.ground = false; P.air = 0; P.spin = 0; P.flip = 0; P.spinVel = 0; P.flipVel = 0; P.maxRot = 0; P.trickIn = 0; P.sinceIn = 9;
    P.airHeight=0; P.events.push({ t: 'takeoff', rel: P.vy - S.ht, kite: !!kite });
  }

  function airStep(dt, inp, t) {
    P.air += dt; P.onFace *= 1 - Math.min(1, dt * 0.5);
    P.vy -= G * dt;
    if(kite) {const k=kite.state; P.vx+=k.ax*dt; P.vy+=k.ay*dt; P.vz+=k.az*dt;}
    // von der Lippe abgesprungen: die Welle nimmt den Fahrer in Laufrichtung mit (Gischt/Lippe), damit er wieder vor dem Kamm landet
    if (P.fromFace) P.vz += (F.c - P.vz) * Math.min(1, C.airCarry * dt);
    const sp = Math.hypot(P.vx, P.vy, P.vz), d = 0.003 * sp * dt; P.vx -= P.vx * d; P.vy -= P.vy * d; P.vz -= P.vz * d;
    // Drehungen wie beim Board: Wischen gibt Drehimpuls, Halten bremst; Tastatur: lenken = drehen
    const si = (inp.spinImp ?? 0) + (holdMode ? (inp.steer ?? 0)*1.5*dt : (inp.steerSpin ? -(inp.steer ?? 0) * 1.6 * dt : 0)), fi = inp.flipImp ?? 0;
    P.spinVel -= si * 5.5; P.flipVel += fi * 5; P.trickIn += Math.abs(si) + Math.abs(fi);
    if (Math.abs(si) + Math.abs(fi) > 0.002) P.sinceIn = 0; else P.sinceIn += dt;
    const damp = Math.exp(-(inp.hold ? 5 : 0.8) * dt); P.spinVel *= damp; P.flipVel *= damp;
    P.spinVel = clamp(P.spinVel, -8, 8); P.flipVel = clamp(P.flipVel, -7, 7);
    P.maxRot = Math.max(P.maxRot, Math.abs(P.spinVel) + Math.abs(P.flipVel));
    P.spin += P.spinVel * dt; P.yaw += P.spinVel * dt; P.flip += P.flipVel * dt;
    P.x += P.vx * dt; P.y += P.vy * dt; P.z += P.vz * dt;
    if(coast&&coast.distance(P.x,P.z)<1.0){P.z=coast.shoreAt(P.x)-1.0;P.vz=Math.min(0,P.vz);P.vx*=Math.exp(-dt*1.6);}
    const h = F.height(P.x, P.z, t + dt), ht = F.dhdt(P.x, P.z, t + dt);
    P.airHeight=Math.max(P.airHeight||0,P.y-h);
    // Landehilfe (wie Board): ohne Trickeingabe kurz vor dem Wasser sauber ausrichten – zur Fahrtrichtung RELATIV zum Wasser
    const tg = (P.y - h) / Math.max(1, ht - P.vy);
    if (tg < 0.4 && P.air > 0.25) {
      const U = F.waterU(P.x, P.z, t), hv = Math.atan2(-P.vx, -(P.vz - U)), d0 = wrap(P.yaw - hv), tgt = Math.abs(d0) > Math.PI / 2 ? Math.sign(d0) * Math.PI : 0, dy = tgt - d0;
      const f = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), df = f > Math.PI ? Math.PI * 2 - f : -f;
      if (P.trickIn < 0.12 || P.sinceIn > 0.1) {
        const a = P.trickIn < 0.12 ? 5 : 3.5; const c = Math.sign(dy) * Math.min(Math.abs(dy), a * dt); P.yaw += c; P.spin += c;
        if (P.trickIn < 0.12 || Math.abs(df) < 2.3) P.flip += Math.sign(df) * Math.min(Math.abs(df), a * dt);
        P.spinVel *= 0.9; P.flipVel *= 0.9;
      }
    }
    if (P.y <= h) land(h, t + dt);
  }

  function land(h, t) {
    const S = surf(P.x, P.z, t); P.y = h; P.ground = true;
    // Aufprall RELATIV zur bewegten Oberfläche (eine steigende Flanke trifft härter, eine fallende weicher)
    const vn = -(P.vx * S.nx + P.vy * S.ny + P.vz * S.nz - S.ny * S.ht);
    const rx = P.vx, rz = P.vz - S.U, hv = Math.atan2(-rx, -rz), dYaw = wrap(P.yaw - hv);
    const yawErr = Math.min(Math.abs(dYaw), Math.abs(Math.abs(dYaw) - Math.PI));
    const fr = ((P.flip % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), flipErr = fr > Math.PI ? Math.PI * 2 - fr : fr;
    const slow = Math.hypot(rx, rz) < 4, err = Math.max(slow ? 0 : yawErr, flipErr / 0.95) + Math.max(0, Math.abs(P.spinVel) + Math.abs(P.flipVel) - 4) * 0.05 + Math.max(0, vn - 9) * 0.05;
    const flips = Math.round(Math.abs(P.flip) / (Math.PI * 2)), spins = Math.round(Math.abs(P.spin) / Math.PI) * 180;
    let grade = P.air < 0.3 ? 'klein' : err < 0.35 ? 'perfekt' : err < 0.75 ? 'sauber' : err < 1.3 ? 'unsicher' : 'sturz';
    if (vn > C.hardLand) grade = 'sturz';
    P.spinVel = 0; P.flipVel = 0;
    if (grade === 'sturz') { wipeout(vn > C.hardLand ? 'Zu hart aufgeschlagen!' : 'Verkantet!'); return; }
    if (Math.abs(Math.abs(dYaw) - Math.PI) < 0.8) P.yaw = wrap(P.yaw + Math.PI); else if (grade === 'unsicher') { P.yaw = hv; P.vx *= 0.75; P.vz = (P.vz - S.U) * 0.75 + S.U; }
    // Normalanteil (relativ) weg, Rest bleibt
    P.vx += vn * S.nx; P.vy += vn * S.ny; P.vz += vn * S.nz;
    P.landDip = Math.min(0.6, vn * 0.06 + (grade === 'unsicher' ? 0.25 : 0));
    P.events.push({ t: 'land', air: P.air, spins, flips, dir: Math.sign(P.flip), grade, height:P.airHeight||0, kite:!!kite, hard: vn, wobbly: grade === 'unsicher' });
    P.flip = 0; P.spin = 0;
  }
  function wipeout(why) {
    P.crash = 1.8; P.ground = true; P.events.push({ t: 'crash', why });
    P.crashSpin = [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 12];
  }
  function crashStep(dt, t) {
    P.crash -= dt; const U = F.waterU(P.x, P.z, t), d = Math.exp(-2.5 * dt);
    P.vx *= d; P.vz = (P.vz - U) * d + U; P.x += P.vx * dt; P.z += P.vz * dt; P.y = F.height(P.x, P.z, t + dt) - 0.3; P.vy = 0;
    for (let i = 0; i < 3; i++) P.crashSpin[i] *= Math.exp(-1.6 * dt);
    if (P.crash <= 0) { P.placeOnWave(); P.events.push({ t: 'respawn' }); }
  }
  /** auf die obere Flanke der besten Welle setzen, mit Fahrt entlang des Kamms */
  P.placeOnWave = function (dir) {
    const i = F.bestWave(P.x, P.z, P.t); if (i < 0) return false;
    const w = F.wave(i), fr = F.breakX(i, P.t);
    dir = w.bDir;   // mit der Bruchstelle im Rücken fahren
    if (fr != null && w.bDir * (P.x - fr) < 20) P.x = fr + w.bDir * 28;   // im Weißwasser oder knapp davor? -> deutlich vor die Bruchstelle
    const Lw = F.localAt(i, P.x, P.t); P.z = Lw.zc + C.pocket * Lw.Lf; P.y = F.height(P.x, P.z, P.t);
    P.wave = F.wave(i); P.ground = true; P.air = 0; P.crash = 0; P.flip = 0; P.spin = 0; P.spinVel = 0; P.flipVel = 0; P.landDip = 0; P.lostT = 0;
    const sp = 11, ang = 0.35, hx = dir * Math.cos(ang), hz = Math.sin(ang);
    P.yaw = Math.atan2(-hx, -hz); if(holdMode){P.rideDir=0;P.turnRate=0;P.yaw=Math.PI;P.vx=0;P.vz=F.c+2;P.vy=0;P.steerS=0;P.onFace=1;P.speed=Math.hypot(P.vx,P.vz);return true;} P.vx = hx * sp; P.vz = F.c; P.vy = 0; P.steerS = 0; P.onFace = 1; P.speed = Math.hypot(P.vx, P.vz);
    return true;
  };
  /** Bildrate-unabhängig: Zeit eines Bildes in feste Schritte zerlegen (Rest bleibt für das nächste Bild) */
  P.advance = function (frameDt, inp) {
    P.acc += Math.min(0.1, frameDt); let n = 0;
    while (P.acc >= C.step - 1e-9 && n < 12) { P.step(C.step, inp); inp.spinImp = 0; inp.flipImp = 0; P.acc -= C.step; n++; }
    return n;
  };
  P.placeAt = function (x, t) { P.x = x; P.t = t; P.placeOnWave(1); };
  return P;
}
