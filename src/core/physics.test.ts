import { MAX_SPEED, PhysicsWorld, circle, makeFlipper, segment } from './physics';

const DT = 1 / 120;

function world(): PhysicsWorld {
  const w = new PhysicsWorld();
  w.ball.frozen = false;
  return w;
}

describe('physique', () => {
  test('la bille tombe et se pose sur un sol', () => {
    const w = world();
    w.colliders.push(segment(0, 100, 400, 100));
    w.ball.x = 200;
    w.ball.y = 0;
    for (let i = 0; i < 240; i++) w.step(DT);
    expect(w.ball.y).toBeLessThan(100);
    expect(w.ball.y).toBeGreaterThan(80);
    expect(Math.abs(w.ball.vy)).toBeLessThan(40);
  });

  test('anti-tunneling : un mur fin arrête une bille à vitesse maximale', () => {
    for (const angle of [0, 0.3, 0.8, 1.2]) {
      const w = world();
      w.gravity = 0;
      w.colliders.push(segment(300, -200, 300, 200, { thickness: 1 }));
      w.ball.x = 0;
      w.ball.y = 0;
      w.ball.vx = Math.cos(angle) * MAX_SPEED;
      w.ball.vy = Math.sin(angle) * MAX_SPEED * 0.1;
      for (let i = 0; i < 60; i++) w.step(DT);
      expect(w.ball.x).toBeLessThan(300);
    }
  });

  test('porte à sens unique : traversable vers le haut, solide par-dessus', () => {
    const up = world();
    up.gravity = 0;
    up.colliders.push(segment(0, 0, 400, 0, { oneWayNormal: { x: 0, y: -1 } }));
    up.ball.x = 200;
    up.ball.y = 50;
    up.ball.vy = -800;
    for (let i = 0; i < 30; i++) up.step(DT);
    expect(up.ball.y).toBeLessThan(-50);

    const down = world();
    down.colliders.push(segment(0, 0, 400, 0, { oneWayNormal: { x: 0, y: -1 } }));
    down.ball.x = 200;
    down.ball.y = -60;
    down.ball.vy = 600;
    for (let i = 0; i < 60; i++) down.step(DT);
    expect(down.ball.y).toBeLessThan(0);
  });

  test('un bumper renvoie la bille avec sa vitesse de kick', () => {
    const w = world();
    w.gravity = 0;
    w.colliders.push(circle(200, 0, 20, { restitution: 0, kick: 700 }));
    w.ball.x = 100;
    w.ball.y = 0;
    w.ball.vx = 200;
    let contacts = 0;
    for (let i = 0; i < 120; i++) contacts += w.step(DT).contacts.length;
    expect(contacts).toBeGreaterThan(0);
    expect(w.ball.vx).toBeLessThan(-650);
  });

  test('un flipper frappé lance la bille vers le haut', () => {
    const w = world();
    const f = makeFlipper('left', 122, 610);
    w.flippers.push(f);
    const t = 0.55;
    const px = f.px + Math.cos(f.angle) * f.length * t;
    const py = f.py + Math.sin(f.angle) * f.length * t;
    w.ball.x = px + Math.sin(f.angle) * 20;
    w.ball.y = py - Math.cos(f.angle) * 20;
    f.pressed = true;
    let minVy = 0;
    for (let i = 0; i < 20; i++) {
      w.step(DT);
      minVy = Math.min(minVy, w.ball.vy);
    }
    expect(minVy).toBeLessThan(-1000);
  });
});
