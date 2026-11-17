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

function feed(tracker, exerciseId, landmarks, frames = 1, target = 10) {
  for (let frame = 0; frame < frames; frame += 1) {
    processExercisePose(tracker, exerciseId, landmarks, target);
  }
}

test('counts a full arm raise and return', () => {
  const tracker = createExerciseRepetitionTracker();
  feed(tracker, 'bracos', pose({ leftWrist: 0.05, rightWrist: 0.05 }), 2);
  feed(tracker, 'bracos', pose(), 2);
  assert.equal(tracker.movementCount, 1);
});

test('calibrates a standing pose and counts an alternating march cycle', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'marcha', startingPose, 8);
  assert.equal(
    processExercisePose(tracker, 'marcha', startingPose, 10).isCalibrating,
    false,
  );

  feed(tracker, 'marcha', pose({ leftKnee: 0.61 }), 2);
  feed(tracker, 'marcha', startingPose, 2);
  assert.equal(tracker.movementCount, 0);

  feed(tracker, 'marcha', pose({ rightKnee: 0.61 }), 2);
  feed(tracker, 'marcha', startingPose, 2);
  assert.equal(tracker.movementCount, 1);
});

test('counts one lateral leg repetition after both legs return', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'elevacao_lateral_perna', startingPose, 8);

  feed(tracker, 'elevacao_lateral_perna', pose({ leftAnkleX: 0.62 }), 2);
  feed(tracker, 'elevacao_lateral_perna', startingPose, 2);
  assert.equal(tracker.movementCount, 0);
  feed(tracker, 'elevacao_lateral_perna', pose({ rightAnkleX: 0.38 }), 2);
  feed(tracker, 'elevacao_lateral_perna', startingPose, 2);
  assert.equal(tracker.movementCount, 1);
});

test('counts a side-bend repetition after leaning both directions', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'inclinacao_lateral', startingPose, 8);

  feed(tracker, 'inclinacao_lateral', pose({ shoulderX: 0.42 }), 2);
  feed(tracker, 'inclinacao_lateral', startingPose, 2);
  assert.equal(tracker.movementCount, 0);
  feed(tracker, 'inclinacao_lateral', pose({ shoulderX: 0.58 }), 2);
  feed(tracker, 'inclinacao_lateral', startingPose, 2);
  assert.equal(tracker.movementCount, 1);
});

test('counts a partial squat and return', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'agachamento_parcial', startingPose, 8);

  const squatPose = pose({ shoulderY: 0.26, hipY: 0.61 });
  feed(tracker, 'agachamento_parcial', squatPose, 2);
  feed(tracker, 'agachamento_parcial', startingPose, 2);
  assert.equal(tracker.movementCount, 1);
});

test('ignores invisible knees and never exceeds the repetition target', () => {
  const tracker = createExerciseRepetitionTracker();
  const startingPose = pose();
  feed(tracker, 'marcha', startingPose, 8);

  const raisedPose = pose({ leftKnee: 0.61 });
  raisedPose[25].visibility = 0.1;
  feed(tracker, 'marcha', raisedPose, 2, 1);
  feed(tracker, 'marcha', startingPose, 2, 1);
  assert.equal(tracker.movementCount, 0);

  feed(tracker, 'marcha', pose({ leftKnee: 0.61 }), 2, 1);
  feed(tracker, 'marcha', startingPose, 2, 1);
  assert.equal(tracker.movementCount, 0);

  feed(tracker, 'marcha', pose({ rightKnee: 0.61 }), 2, 1);
  feed(tracker, 'marcha', startingPose, 2, 1);
  assert.equal(tracker.movementCount, 1);

  feed(tracker, 'marcha', pose({ leftKnee: 0.61 }), 2, 1);
  feed(tracker, 'marcha', startingPose, 2, 1);
  feed(tracker, 'marcha', pose({ rightKnee: 0.61 }), 2, 1);
  feed(tracker, 'marcha', startingPose, 2, 1);
  assert.equal(tracker.movementCount, 1);
});
