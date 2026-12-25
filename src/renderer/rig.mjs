// The one animation system. A hero returns a rig of named joints; every hero
// with those joints animates the same way.

/**
 * rig: { root, body, head, eyes[], armL, armR, legL, legR, update?(pose) }
 */
export function applyPose(rig, p) {
  rig.body.position.set(0, p.bob, p.flipZ ?? 0);
  const fit = p.flipScale ?? 1;
  rig.root.scale.set((2 - p.squash) * fit, p.squash * fit, (2 - p.squash) * fit);
  rig.body.rotation.set(-(p.flip ?? 0), p.yaw, p.lean);
  rig.head.rotation.set(0, p.headTurn, p.headTilt);
  rig.armL.rotation.set(-p.armForward * 0.5, 0, -p.armL);
  rig.armR.rotation.set(-p.armForward, 0, p.armR);
  rig.legL.rotation.x = p.legSwing;
  rig.legR.rotation.x = p.legSwing * 0.6;
  for (const eye of rig.eyes) eye.scale.y = p.eyeOpen;
  rig.update?.(p);
}
