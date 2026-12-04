const MIN_LANDMARK_VISIBILITY = 0.35;
const LEG_CALIBRATION_FRAMES = 8;
const REQUIRED_TRANSITION_FRAMES = 2;
const MARCH_FOOT_LIFT_THRESHOLD = 0.1;
const LATERAL_LEG_LIFT_THRESHOLD = 0.25;
const SQUAT_KNEE_FLEXION_THRESHOLD_DEGREES = 10;
const SQUAT_REARM_FLEXION_THRESHOLD_DEGREES = 4;
const SIDE_BEND_THRESHOLD = 0.12;

const legLandmarks = [
  { shoulder: 11, hip: 23, knee: 25, ankle: 27 },
  { shoulder: 12, hip: 24, knee: 26, ankle: 28 },
];

function isVisible(point) {
  return (
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    (point.visibility ?? point.presence ?? 1) >= MIN_LANDMARK_VISIBILITY
  );
}

function isVisible3D(point) {
  return isVisible(point) && Number.isFinite(point.z);
}

function median(values) {
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function getVisibleWorldLegs(worldLandmarks, tracker) {
  if (!worldLandmarks || worldLandmarks.length < 29) return [];
  return legLandmarks.flatMap((indices, side) => {
    const shoulder = worldLandmarks[indices.shoulder];
    const hip = worldLandmarks[indices.hip];
    const knee = worldLandmarks[indices.knee];
    const ankle = worldLandmarks[indices.ankle];
    if (![shoulder, hip, knee, ankle].every(isVisible3D)) return [];

    const torsoLength = Math.hypot(
      shoulder.x - hip.x,
      shoulder.y - hip.y,
      shoulder.z - hip.z,
    );
    if (torsoLength < 0.08) return [];

    const ankleYRelative = (ankle.y - hip.y) / torsoLength;
    const ankleXRelative = (ankle.x - hip.x) / torsoLength;
    if (tracker.legBaselineFrames[side] < LEG_CALIBRATION_FRAMES) {
      tracker.ankleYBaselineSamples[side].push(ankleYRelative);
      tracker.ankleXBaselineSamples[side].push(ankleXRelative);
      tracker.legBaselineFrames[side] += 1;
      if (tracker.legBaselineFrames[side] === LEG_CALIBRATION_FRAMES) {
        tracker.ankleYBaselines[side] = median(
          tracker.ankleYBaselineSamples[side],
        );
        tracker.ankleXBaselines[side] = median(
          tracker.ankleXBaselineSamples[side],
        );
      }
    }

    if (tracker.legBaselineFrames[side] < LEG_CALIBRATION_FRAMES) return [];
    return [{
      side,
      footLift: tracker.ankleYBaselines[side] - ankleYRelative,
      lateralLift: Math.abs(ankleXRelative)
        - Math.abs(tracker.ankleXBaselines[side]),
    }];
  });
}

function getVisibleWorldArms(worldLandmarks) {
  if (!worldLandmarks || worldLandmarks.length < 25) return [];
  return [
    { shoulder: 11, hip: 23, wrist: 15 },
    { shoulder: 12, hip: 24, wrist: 16 },
  ].flatMap(({ shoulder: shoulderIndex, hip: hipIndex, wrist: wristIndex }) => {
    const shoulder = worldLandmarks[shoulderIndex];
    const hip = worldLandmarks[hipIndex];
    const wrist = worldLandmarks[wristIndex];
    if (![shoulder, hip, wrist].every(isVisible3D)) return [];

    const torsoLength = Math.hypot(
      shoulder.x - hip.x,
      shoulder.y - hip.y,
      shoulder.z - hip.z,
    );
    if (torsoLength < 0.08) return [];

    const wristHeight = (wrist.y - shoulder.y) / torsoLength;
    return [{
      raised: wristHeight < -0.08,
      returned: wristHeight >= -0.02,
    }];
  });
}

function getSideBendLean(worldLandmarks, tracker) {
  if (!worldLandmarks || worldLandmarks.length < 25) return null;
  const points = [11, 12, 23, 24].map((index) => worldLandmarks[index]);
  if (!points.every(isVisible3D)) return null;

  const shoulderX = (points[0].x + points[1].x) / 2;
  const shoulderY = (points[0].y + points[1].y) / 2;
  const shoulderZ = (points[0].z + points[1].z) / 2;
  const hipX = (points[2].x + points[3].x) / 2;
  const hipY = (points[2].y + points[3].y) / 2;
  const hipZ = (points[2].z + points[3].z) / 2;
  const torsoLength = Math.hypot(
    shoulderX - hipX,
    shoulderY - hipY,
    shoulderZ - hipZ,
  );
  if (torsoLength < 0.08) return null;

  const lean = (shoulderX - hipX) / torsoLength;
  if (tracker.sideBendBaselineFrames < LEG_CALIBRATION_FRAMES) {
    tracker.sideBendLeanSamples.push(lean);
    tracker.sideBendBaselineFrames += 1;
    if (tracker.sideBendBaselineFrames === LEG_CALIBRATION_FRAMES) {
      tracker.sideBendLeanBaseline = median(tracker.sideBendLeanSamples);
    }
  }

  if (tracker.sideBendBaselineFrames < LEG_CALIBRATION_FRAMES) return null;
  return lean - tracker.sideBendLeanBaseline;
}

function getJointAngle(first, joint, last) {
  const firstVector = [
    first.x - joint.x,
    first.y - joint.y,
    first.z - joint.z,
  ];
  const lastVector = [
    last.x - joint.x,
    last.y - joint.y,
    last.z - joint.z,
  ];
  const dotProduct = firstVector.reduce(
    (total, value, index) => total + value * lastVector[index],
    0,
  );
  const firstLength = Math.hypot(...firstVector);
  const lastLength = Math.hypot(...lastVector);
  if (firstLength < 0.001 || lastLength < 0.001) return null;

  const cosine = Math.max(-1, Math.min(1, dotProduct / (firstLength * lastLength)));
  return Math.acos(cosine) * (180 / Math.PI);
}

function getSquatMeasurement(worldLandmarks, tracker) {
  if (!worldLandmarks || worldLandmarks.length < 29) return null;
  const kneeAngles = [[23, 25, 27], [24, 26, 28]].flatMap(([hipIndex, kneeIndex, ankleIndex]) => {
    const points = [hipIndex, kneeIndex, ankleIndex].map((index) => worldLandmarks[index]);
    if (!points.every(isVisible3D)) return [];

    const angle = getJointAngle(points[0], points[1], points[2]);
    return angle === null ? [] : [angle];
  });
  if (kneeAngles.length === 0) return null;
  const kneeAngle = kneeAngles.reduce((total, angle) => total + angle, 0) / kneeAngles.length;
  if (tracker.squatBaselineFrames < LEG_CALIBRATION_FRAMES) {
    tracker.squatKneeAngleSamples.push(kneeAngle);
    tracker.squatBaselineFrames += 1;
    if (tracker.squatBaselineFrames === LEG_CALIBRATION_FRAMES) {
      tracker.squatKneeAngleBaseline = median(tracker.squatKneeAngleSamples);
    }
  }

  if (tracker.squatBaselineFrames < LEG_CALIBRATION_FRAMES) return null;
  return {
    kneeFlexion: tracker.squatKneeAngleBaseline - kneeAngle,
  };
}

function completeAlternatingRepetition(tracker, completedSides, side, targetRepetitions) {
  completedSides[side] = true;
  if (completedSides.every(Boolean)) {
    tracker.movementCount = Math.min(targetRepetitions, tracker.movementCount + 1);
    completedSides.fill(false);
  }
}

function advancePhase(state, isRaised, isReturned, onComplete) {
  const shouldTransition = state.phase === 'down' ? isRaised : isReturned;
  state.transitionFrames = shouldTransition ? state.transitionFrames + 1 : 0;
  if (state.transitionFrames < REQUIRED_TRANSITION_FRAMES) return;

  state.transitionFrames = 0;
  if (state.phase === 'down') {
    state.phase = 'raised';
  } else {
    state.phase = 'down';
    onComplete();
  }
}

function advanceSquatPhase(tracker, kneeFlexion, targetRepetitions) {
  const state = tracker.squat;
  const shouldTransition = state.phase === 'down'
    ? kneeFlexion >= SQUAT_KNEE_FLEXION_THRESHOLD_DEGREES
    : kneeFlexion <= SQUAT_REARM_FLEXION_THRESHOLD_DEGREES;
  state.transitionFrames = shouldTransition ? state.transitionFrames + 1 : 0;
  if (state.transitionFrames < REQUIRED_TRANSITION_FRAMES) return;

  state.transitionFrames = 0;
  if (state.phase === 'down') {
    state.phase = 'raised';
    tracker.movementCount = Math.min(targetRepetitions, tracker.movementCount + 1);
  } else {
    state.phase = 'down';
  }
}

export function createExerciseRepetitionTracker() {
  return {
    movementCount: 0,
    arm: { phase: 'down', transitionFrames: 0 },
    marchLegs: [
      { phase: 'down', transitionFrames: 0 },
      { phase: 'down', transitionFrames: 0 },
    ],
    marchCompletedSides: [false, false],
    lateralLegs: [
      { phase: 'down', transitionFrames: 0 },
      { phase: 'down', transitionFrames: 0 },
    ],
    lateralLegCompletedSides: [false, false],
    legBaselineFrames: [0, 0],
    ankleYBaselineSamples: [[], []],
    ankleXBaselineSamples: [[], []],
    ankleYBaselines: [null, null],
    ankleXBaselines: [null, null],
    sideBend: {
      phase: 'down',
      transitionFrames: 0,
      direction: 0,
      completedDirections: [false, false],
    },
    squat: { phase: 'down', transitionFrames: 0 },
    sideBendBaselineFrames: 0,
    sideBendLeanSamples: [],
    sideBendLeanBaseline: null,
    squatBaselineFrames: 0,
    squatKneeAngleSamples: [],
    squatKneeAngleBaseline: null,
  };
}

export function isExercisePoseCalibrating(tracker, exerciseId) {
  if (exerciseId === 'bracos') return false;
  if (['marcha', 'elevacao_lateral_perna'].includes(exerciseId)) {
    return !tracker.legBaselineFrames.every(
      (frames) => frames >= LEG_CALIBRATION_FRAMES,
    );
  }
  if (exerciseId === 'inclinacao_lateral') {
    return tracker.sideBendBaselineFrames < LEG_CALIBRATION_FRAMES;
  }
  if (exerciseId === 'agachamento_parcial') {
    return tracker.squatBaselineFrames < LEG_CALIBRATION_FRAMES;
  }
  return false;
}

export function processExercisePose(
  tracker,
  exerciseId,
  landmarks,
  targetRepetitions,
  worldLandmarks = [],
) {
  if (tracker.movementCount >= targetRepetitions) {
    return { movementCount: tracker.movementCount, isCalibrating: false };
  }

  if (exerciseId === 'bracos') {
    const visibleArms = getVisibleWorldArms(worldLandmarks);

    if (visibleArms.length > 0) {
      const raised = visibleArms.some(({ raised: isRaised }) => isRaised);
      const returned = visibleArms.every(({ returned: isReturned }) => isReturned);
      advancePhase(tracker.arm, raised, returned, () => {
        tracker.movementCount = Math.min(
          targetRepetitions,
          tracker.movementCount + 1,
        );
      });
    } else {
      tracker.arm.transitionFrames = 0;
    }
    return { movementCount: tracker.movementCount, isCalibrating: false };
  }

  const worldLegs = ['marcha', 'elevacao_lateral_perna'].includes(exerciseId)
    ? getVisibleWorldLegs(worldLandmarks, tracker)
    : [];
  const isCalibrating = isExercisePoseCalibrating(tracker, exerciseId);

  if (exerciseId === 'marcha') {
    worldLegs.forEach(({ side, footLift }) => {
      const state = tracker.marchLegs[side];
      advancePhase(
        state,
        footLift >= MARCH_FOOT_LIFT_THRESHOLD,
        footLift < MARCH_FOOT_LIFT_THRESHOLD * 0.4,
        () => {
          completeAlternatingRepetition(
            tracker,
            tracker.marchCompletedSides,
            side,
            targetRepetitions,
          );
        },
      );
    });
    legLandmarks.forEach((_, side) => {
      if (!worldLegs.some((leg) => leg.side === side)) {
        tracker.marchLegs[side].transitionFrames = 0;
      }
    });
  } else if (exerciseId === 'elevacao_lateral_perna') {
    worldLegs.forEach(({ side, lateralLift }) => {
      advancePhase(
        tracker.lateralLegs[side],
        lateralLift >= LATERAL_LEG_LIFT_THRESHOLD,
        lateralLift < LATERAL_LEG_LIFT_THRESHOLD * 0.4,
        () => {
          completeAlternatingRepetition(
            tracker,
            tracker.lateralLegCompletedSides,
            side,
            targetRepetitions,
          );
        },
      );
    });
    tracker.lateralLegs.forEach((state, side) => {
      if (!worldLegs.some((leg) => leg.side === side)) {
        state.transitionFrames = 0;
      }
    });
  } else {
    if (exerciseId === 'inclinacao_lateral') {
      const lean = getSideBendLean(worldLandmarks, tracker);
      if (lean !== null) {
        const state = tracker.sideBend;
        if (state.phase === 'down' && Math.abs(lean) >= SIDE_BEND_THRESHOLD) {
          state.direction = Math.sign(lean);
        }
        advancePhase(
          state,
          Math.abs(lean) >= SIDE_BEND_THRESHOLD,
          Math.abs(lean) < SIDE_BEND_THRESHOLD * 0.4,
          () => {
            const directionIndex = state.direction > 0 ? 1 : 0;
            state.completedDirections[directionIndex] = true;
            if (state.completedDirections.every(Boolean)) {
              tracker.movementCount = Math.min(
                targetRepetitions,
                tracker.movementCount + 1,
              );
              state.completedDirections.fill(false);
            }
          },
        );
      } else {
        tracker.sideBend.transitionFrames = 0;
      }
    } else if (exerciseId === 'agachamento_parcial') {
      const squat = getSquatMeasurement(worldLandmarks, tracker);
      if (squat) {
        advanceSquatPhase(tracker, squat.kneeFlexion, targetRepetitions);
      } else {
        tracker.squat.transitionFrames = 0;
      }
    }
  }

  return { movementCount: tracker.movementCount, isCalibrating };
}
