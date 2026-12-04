import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createExerciseRepetitionTracker,
  processExercisePose,
} from './exerciseRepetitionTracker.js';

function pose({
  leftKnee = 0.68,
  rightKnee = 0.68,
  leftAnkle = 0.82,
  rightAnkle = 0.82,
  leftAnkleX = 0.5,
  rightAnkleX = 0.5,
  leftWrist = 0.42,
  rightWrist = 0.42,
  shoulderX = 0.5,
  shoulderY = 0.2,
  hipX = 0.5,
  hipY = 0.55,
} = {}) {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 1,
  }));
  landmarks[11].x = shoulderX;
  landmarks[12].x = shoulderX;
  landmarks[11].y = shoulderY;
  landmarks[12].y = shoulderY;
  landmarks[15].y = leftWrist;
  landmarks[16].y = rightWrist;
  landmarks[23].x = hipX;
  landmarks[24].x = hipX;
  landmarks[23].y = hipY;
  landmarks[24].y = hipY;
  landmarks[25].y = leftKnee;
  landmarks[26].y = rightKnee;
  landmarks[27].x = leftAnkleX;
  landmarks[28].x = rightAnkleX;
  landmarks[27].y = leftAnkle;
  landmarks[28].y = rightAnkle;
  return landmarks;
}

function hideLandmarks(landmarks, indices) {
  indices.forEach((index) => {
    landmarks[index].visibility = 0.1;
  });
  return landmarks;
}

function worldPose({ kneeFlexionDegrees = 0, scale = 1, depth = 0 } = {}) {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    z: depth,
    visibility: 1,
  }));
  const radians = (kneeFlexionDegrees * Math.PI) / 180;
  const ankleY = -Math.cos(radians) * scale;
  const ankleZ = depth + Math.sin(radians) * scale;

  [[23, 25, 27, -0.1], [24, 26, 28, 0.1]].forEach(
    ([hipIndex, kneeIndex, ankleIndex, x]) => {
      landmarks[hipIndex] = { x: x * scale, y: scale, z: depth, visibility: 1 };
      landmarks[kneeIndex] = { x: x * scale, y: 0, z: depth, visibility: 1 };
      landmarks[ankleIndex] = {
        x: x * scale,
        y: ankleY,
        z: ankleZ,
        visibility: 1,
      };
    },
  );
  return landmarks;
}

function worldMovementPose({
  leftFootLift = 0,
  rightFootLift = 0,
  leftLateralLift = 0,
  rightLateralLift = 0,
  leanRatio = 0,
  leftArmRaised = false,
  rightArmRaised = false,
  scale = 1,
  depth = 0,
  translateX = 0,
  translateY = 0,
} = {}) {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: translateX,
    y: translateY,
    z: depth,
    visibility: 1,
  }));
  [
    [11, 23, 25, 27, 15, -0.1, leftFootLift, leftLateralLift, leftArmRaised],
    [12, 24, 26, 28, 16, 0.1, rightFootLift, rightLateralLift, rightArmRaised],
  ].forEach(([
    shoulder,
    hip,
    knee,
    ankle,
    wrist,
    x,
    footLift,
    lateralLift,
    armRaised,
  ]) => {
    landmarks[shoulder] = {
      x: (x + (leanRatio * 0.5)) * scale + translateX,
      y: -0.5 * scale + translateY,
      z: depth,
      visibility: 1,
    };
    landmarks[hip] = {
      x: x * scale + translateX,
      y: translateY,
      z: depth,
      visibility: 1,
    };
    landmarks[knee] = {
      x: x * scale + translateX,
      y: 0.5 * scale + translateY,
      z: depth,
      visibility: 1,
    };
    landmarks[ankle] = {
      x: (x + (Math.sign(x) * lateralLift)) * scale + translateX,
      y: (1 - footLift) * scale + translateY,
      z: depth,
      visibility: 1,
    };
    landmarks[wrist] = {
      x: (x + (leanRatio * 0.5)) * scale + translateX,
      y: (armRaised ? -0.6 : -0.2) * scale + translateY,
      z: depth,
      visibility: 1,
    };
  });
  return landmarks;
}

const worldMarchPose = worldMovementPose;

function feed(tracker, exerciseId, landmarks, frames = 1, target = 10, worldLandmarks) {
  for (let frame = 0; frame < frames; frame += 1) {
    processExercisePose(tracker, exerciseId, landmarks, target, worldLandmarks);
  }
}

test('counts a full arm raise and return', () => {
  const tracker = createExerciseRepetitionTracker();
  feed(
    tracker,
    'bracos',
    pose({ leftWrist: 0.05, rightWrist: 0.05 }),
    2,
    10,
    worldMovementPose({ leftArmRaised: true, rightArmRaised: true }),
  );
  feed(tracker, 'bracos', pose(), 2, 10, worldMovementPose());
  assert.equal(tracker.movementCount, 1);
});

test('does not count approaching the camera as an arm raise', () => {
  const tracker = createExerciseRepetitionTracker();
  feed(
    tracker,
    'bracos',
    pose(),
    8,
    10,
    worldMovementPose(),
  );
  feed(
    tracker,
    'bracos',
    pose({ leftWrist: 0.05, rightWrist: 0.05 }),
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8 }),
  );
  feed(
    tracker,
    'bracos',
    pose(),
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8 }),
  );
  assert.equal(tracker.movementCount, 0);
});

test('calibrates a standing pose and counts an alternating march cycle', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const startingWorldPose = worldMarchPose();
  feed(tracker, 'marcha', startingPose, 8, 10, startingWorldPose);
  assert.equal(
    processExercisePose(
      tracker,
      'marcha',
      startingPose,
      10,
      startingWorldPose,
    ).isCalibrating,
    false,
  );

  feed(
    tracker,
    'marcha',
    pose({ leftKnee: 0.61 }),
    2,
    10,
    worldMarchPose({ leftFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 10, startingWorldPose);
  assert.equal(tracker.movementCount, 0);

  feed(
    tracker,
    'marcha',
    pose({ rightKnee: 0.61 }),
    2,
    10,
    worldMarchPose({ rightFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 10, startingWorldPose);
  assert.equal(tracker.movementCount, 1);
});

test('does not count approaching the camera as lifting the feet', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const startingWorldPose = worldMarchPose();
  feed(tracker, 'marcha', startingPose, 8, 10, startingWorldPose);

  const forwardPose = pose({
    hipY: 0.55,
    leftKnee: 0.55,
    rightKnee: 0.55,
  });
  const forwardWorldPose = worldMarchPose({ scale: 1.6, depth: 0.8 });
  feed(tracker, 'marcha', forwardPose, 2, 10, forwardWorldPose);
  feed(tracker, 'marcha', startingPose, 2, 10, forwardWorldPose);
  assert.equal(tracker.movementCount, 0);
});

test('waits for both legs to be visible before completing leg calibration', () => {
  const tracker = createExerciseRepetitionTracker();
  const oneLegVisible = hideLandmarks(pose(), [27]);
  const oneWorldLegVisible = hideLandmarks(worldMarchPose(), [27]);
  feed(tracker, 'marcha', oneLegVisible, 8, 10, oneWorldLegVisible);
  assert.equal(
    processExercisePose(
      tracker,
      'marcha',
      oneLegVisible,
      10,
      oneWorldLegVisible,
    ).isCalibrating,
    true,
  );

  const bothLegsVisible = pose();
  const bothWorldLegsVisible = worldMarchPose();
  feed(tracker, 'marcha', bothLegsVisible, 8, 10, bothWorldLegsVisible);
  assert.equal(
    processExercisePose(
      tracker,
      'marcha',
      bothLegsVisible,
      10,
      bothWorldLegsVisible,
    ).isCalibrating,
    false,
  );
});

test('counts one lateral leg repetition after both legs return', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const startingWorldPose = worldMovementPose();
  feed(tracker, 'elevacao_lateral_perna', startingPose, 8, 10, startingWorldPose);

  feed(
    tracker,
    'elevacao_lateral_perna',
    pose({ leftAnkleX: 0.38 }),
    2,
    10,
    worldMovementPose({ leftLateralLift: 0.18 }),
  );
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    2,
    10,
    startingWorldPose,
  );
  assert.equal(tracker.movementCount, 0);
  feed(
    tracker,
    'elevacao_lateral_perna',
    pose({ rightAnkleX: 0.62 }),
    2,
    10,
    worldMovementPose({ rightLateralLift: 0.18 }),
  );
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    2,
    10,
    startingWorldPose,
  );
  assert.equal(tracker.movementCount, 1);
});

test('does not count moving a leg inward as a lateral raise', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose({ rightAnkleX: 0.62 });
  const startingWorldPose = worldMovementPose({ rightLateralLift: 0.18 });
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    8,
    10,
    startingWorldPose,
  );

  feed(
    tracker,
    'elevacao_lateral_perna',
    pose({ rightAnkleX: 0.5 }),
    2,
    10,
    worldMovementPose(),
  );
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    2,
    10,
    startingWorldPose,
  );
  assert.equal(tracker.movementCount, 0);
});

test('does not count camera perspective as a lateral leg raise', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const translatedWorldPose = worldMovementPose({
    scale: 1.6,
    depth: 0.8,
  });
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    8,
    10,
    worldMovementPose(),
  );
  feed(
    tracker,
    'elevacao_lateral_perna',
    pose({ leftAnkleX: 0.62, rightAnkleX: 0.38 }),
    2,
    10,
    translatedWorldPose,
  );
  feed(
    tracker,
    'elevacao_lateral_perna',
    startingPose,
    2,
    10,
    translatedWorldPose,
  );
  assert.equal(tracker.movementCount, 0);
});

test('counts a side-bend repetition after leaning both directions', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = hideLandmarks(pose(), [27, 28]);
  const startingWorldPose = worldMovementPose();
  feed(tracker, 'inclinacao_lateral', startingPose, 8, 10, startingWorldPose);

  feed(
    tracker,
    'inclinacao_lateral',
    hideLandmarks(pose({ shoulderX: 0.42 }), [27, 28]),
    2,
    10,
    worldMovementPose({ leanRatio: -0.35 }),
  );
  feed(tracker, 'inclinacao_lateral', startingPose, 2, 10, startingWorldPose);
  assert.equal(tracker.movementCount, 0);
  feed(
    tracker,
    'inclinacao_lateral',
    hideLandmarks(pose({ shoulderX: 0.58 }), [27, 28]),
    2,
    10,
    worldMovementPose({ leanRatio: 0.35 }),
  );
  feed(tracker, 'inclinacao_lateral', startingPose, 2, 10, startingWorldPose);
  assert.equal(tracker.movementCount, 1);
});

test('does not count perspective-induced torso lean as a side bend', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const startingWorldPose = worldMovementPose();
  feed(tracker, 'inclinacao_lateral', startingPose, 8, 10, startingWorldPose);

  feed(
    tracker,
    'inclinacao_lateral',
    pose({ shoulderX: 0.58 }),
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8, translateX: 0.4 }),
  );
  feed(
    tracker,
    'inclinacao_lateral',
    startingPose,
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8, translateX: 0.4 }),
  );
  feed(
    tracker,
    'inclinacao_lateral',
    pose({ shoulderX: 0.42 }),
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8, translateX: 0.4 }),
  );
  feed(
    tracker,
    'inclinacao_lateral',
    startingPose,
    2,
    10,
    worldMovementPose({ scale: 1.6, depth: 0.8, translateX: 0.4 }),
  );
  assert.equal(tracker.movementCount, 0);
});

test('counts a shallow squat on descent and rearms after a small return', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = hideLandmarks(pose(), [11, 12]);
  feed(tracker, 'agachamento_parcial', startingPose, 8, 10, worldPose());

  feed(
    tracker,
    'agachamento_parcial',
    startingPose,
    2,
    10,
    worldPose({ kneeFlexionDegrees: 6 }),
  );
  assert.equal(tracker.movementCount, 0);

  const shallowSquat = hideLandmarks(pose(), [11, 12]);
  const partialFlexion = worldPose({ kneeFlexionDegrees: 12 });
  feed(tracker, 'agachamento_parcial', shallowSquat, 2, 10, partialFlexion);
  assert.equal(tracker.movementCount, 1);

  feed(tracker, 'agachamento_parcial', shallowSquat, 8, 10, partialFlexion);
  assert.equal(tracker.movementCount, 1);

  feed(
    tracker,
    'agachamento_parcial',
    startingPose,
    2,
    10,
    worldPose({ kneeFlexionDegrees: 3 }),
  );
  feed(tracker, 'agachamento_parcial', shallowSquat, 2, 10, partialFlexion);
  assert.equal(tracker.movementCount, 2);
});

test('does not count approaching the camera as a squat', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'agachamento_parcial', startingPose, 8, 10, worldPose());

  feed(
    tracker,
    'agachamento_parcial',
    startingPose,
    2,
    10,
    worldPose({ scale: 1.6, depth: 0.8 }),
  );
  assert.equal(tracker.movementCount, 0);
});

test('does not count upper-body movement as a squat', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'agachamento_parcial', startingPose, 8, 10, worldPose());

  feed(
    tracker,
    'agachamento_parcial',
    pose({ shoulderY: 0.05 }),
    2,
    10,
    worldPose(),
  );
  assert.equal(tracker.movementCount, 0);
});

test('ignores invisible knees and never exceeds the repetition target', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  const startingWorldPose = worldMarchPose();
  feed(tracker, 'marcha', startingPose, 8, 10, startingWorldPose);

  const raisedPose = pose({ leftKnee: 0.61 });
  raisedPose[25].visibility = 0.1;
  const raisedWorldPose = hideLandmarks(
    worldMarchPose({ leftFootLift: 0.08 }),
    [25],
  );
  feed(tracker, 'marcha', raisedPose, 2, 1, raisedWorldPose);
  feed(tracker, 'marcha', startingPose, 2, 1, startingWorldPose);
  assert.equal(tracker.movementCount, 0);

  feed(
    tracker,
    'marcha',
    pose({ leftKnee: 0.61 }),
    2,
    1,
    worldMarchPose({ leftFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 1, startingWorldPose);
  assert.equal(tracker.movementCount, 0);

  feed(
    tracker,
    'marcha',
    pose({ rightKnee: 0.61 }),
    2,
    1,
    worldMarchPose({ rightFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 1, startingWorldPose);
  assert.equal(tracker.movementCount, 1);

  feed(
    tracker,
    'marcha',
    pose({ leftKnee: 0.61 }),
    2,
    1,
    worldMarchPose({ leftFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 1, startingWorldPose);
  feed(
    tracker,
    'marcha',
    pose({ rightKnee: 0.61 }),
    2,
    1,
    worldMarchPose({ rightFootLift: 0.08 }),
  );
  feed(tracker, 'marcha', startingPose, 2, 1, startingWorldPose);
  assert.equal(tracker.movementCount, 1);
});
