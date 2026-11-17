const MIN_LANDMARK_VISIBILITY = 0.35;
const LEG_CALIBRATION_FRAMES = 8;
const REQUIRED_TRANSITION_FRAMES = 2;
const KNEE_LIFT_THRESHOLD = 0.1;
const LATERAL_LEG_LIFT_THRESHOLD = 0.25;
const SQUAT_DEPTH_THRESHOLD = 0.12;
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

function median(values) {
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function getVisibleLegs(landmarks, tracker) {
  return legLandmarks.flatMap((indices, side) => {
    const shoulder = landmarks[indices.shoulder];
    const hip = landmarks[indices.hip];
    const knee = landmarks[indices.knee];
    const ankle = landmarks[indices.ankle];
    if (![shoulder, hip, knee, ankle].every(isVisible)) return [];

    const torsoLength = Math.abs(shoulder.y - hip.y);
    if (torsoLength < 0.08) return [];

    const kneeRelative = (knee.y - hip.y) / torsoLength;
    const ankleRelative = (ankle.y - hip.y) / torsoLength;
    const ankleXRelative = (ankle.x - hip.x) / torsoLength;
    if (tracker.baselineFrames[side] < LEG_CALIBRATION_FRAMES) {
      tracker.kneeBaselineSamples[side].push(kneeRelative);
      tracker.ankleBaselineSamples[side].push(ankleRelative);
      tracker.ankleXBaselineSamples[side].push(ankleXRelative);
      tracker.baselineFrames[side] += 1;
      if (tracker.baselineFrames[side] === LEG_CALIBRATION_FRAMES) {
        tracker.kneeBaselines[side] = median(tracker.kneeBaselineSamples[side]);
        tracker.ankleBaselines[side] = median(tracker.ankleBaselineSamples[side]);
        tracker.ankleXBaselines[side] = median(tracker.ankleXBaselineSamples[side]);
      }
    }

    if (tracker.baselineFrames[side] < LEG_CALIBRATION_FRAMES) return [];
    return [{
      side,
      kneeLift: tracker.kneeBaselines[side] - kneeRelative,
      heelLift: tracker.ankleBaselines[side] - ankleRelative,
      lateralLift: Math.abs(tracker.ankleXBaselines[side] - ankleXRelative),
    }];
  });
}

function getBodyMeasurement(landmarks, tracker) {
  const points = [11, 12, 23, 24, 27, 28].map((index) => landmarks[index]);
  if (!points.every(isVisible)) return null;

  const shoulderX = (landmarks[11].x + landmarks[12].x) / 2;
  const shoulderY = (landmarks[11].y + landmarks[12].y) / 2;
  const hipX = (landmarks[23].x + landmarks[24].x) / 2;
  const hipY = (landmarks[23].y + landmarks[24].y) / 2;
  const ankleY = (landmarks[27].y + landmarks[28].y) / 2;
  const torsoLength = Math.hypot(shoulderX - hipX, shoulderY - hipY);
  if (torsoLength < 0.08) return null;

  const lean = (shoulderX - hipX) / torsoLength;
  const legGap = Math.abs(ankleY - hipY) / torsoLength;
  if (tracker.bodyBaselineFrames < LEG_CALIBRATION_FRAMES) {
    tracker.bodyLeanSamples.push(lean);
    tracker.bodyLegGapSamples.push(legGap);
    tracker.bodyBaselineFrames += 1;
    if (tracker.bodyBaselineFrames === LEG_CALIBRATION_FRAMES) {
      tracker.bodyLeanBaseline = median(tracker.bodyLeanSamples);
      tracker.bodyLegGapBaseline = median(tracker.bodyLegGapSamples);
    }
  }

  if (tracker.bodyBaselineFrames < LEG_CALIBRATION_FRAMES) return null;
  return {
    lean: lean - tracker.bodyLeanBaseline,
    squatDepth: tracker.bodyLegGapBaseline - legGap,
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
    sideBend: {
      phase: 'down',
      transitionFrames: 0,
      direction: 0,
      completedDirections: [false, false],
    },
    squat: { phase: 'down', transitionFrames: 0 },
    baselineFrames: [0, 0],
    kneeBaselineSamples: [[], []],
    ankleBaselineSamples: [[], []],
    ankleXBaselineSamples: [[], []],
    kneeBaselines: [null, null],
    ankleBaselines: [null, null],
    ankleXBaselines: [null, null],
    bodyBaselineFrames: 0,
    bodyLeanSamples: [],
    bodyLegGapSamples: [],
    bodyLeanBaseline: null,
    bodyLegGapBaseline: null,
  };
}

export function isExercisePoseCalibrating(tracker, exerciseId) {
  if (exerciseId === 'bracos') return false;
  if (exerciseId === 'inclinacao_lateral' || exerciseId === 'agachamento_parcial') {
    return tracker.bodyBaselineFrames < LEG_CALIBRATION_FRAMES;
  }
  return !tracker.baselineFrames.some((frames) => frames >= LEG_CALIBRATION_FRAMES);
}

export function processExercisePose(tracker, exerciseId, landmarks, targetRepetitions) {
  if (tracker.movementCount >= targetRepetitions) {
    return { movementCount: tracker.movementCount, isCalibrating: false };
  }

  if (exerciseId === 'bracos') {
    const visibleArms = [
      { shoulder: landmarks[11], wrist: landmarks[15] },
      { shoulder: landmarks[12], wrist: landmarks[16] },
    ].filter(({ shoulder, wrist }) => isVisible(shoulder) && isVisible(wrist));

    if (visibleArms.length > 0) {
      const raised = visibleArms.some(
        ({ shoulder, wrist }) => wrist.y < shoulder.y - 0.08,
      );
      const returned = visibleArms.every(
        ({ shoulder, wrist }) => wrist.y >= shoulder.y - 0.02,
      );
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

  const visibleLegs = getVisibleLegs(landmarks, tracker);
  const isCalibrating = isExercisePoseCalibrating(tracker, exerciseId);

  if (exerciseId === 'marcha') {
    visibleLegs.forEach(({ side, kneeLift }) => {
      const state = tracker.marchLegs[side];
      advancePhase(
        state,
        kneeLift >= KNEE_LIFT_THRESHOLD,
        kneeLift < KNEE_LIFT_THRESHOLD * 0.4,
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
      if (!visibleLegs.some((leg) => leg.side === side)) {
        tracker.marchLegs[side].transitionFrames = 0;
      }
    });
  } else if (exerciseId === 'elevacao_lateral_perna') {
    visibleLegs.forEach(({ side, lateralLift }) => {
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
      if (!visibleLegs.some((leg) => leg.side === side)) {
        state.transitionFrames = 0;
      }
    });
  } else {
    const body = getBodyMeasurement(landmarks, tracker);
    if (exerciseId === 'inclinacao_lateral') {
      if (body) {
        const state = tracker.sideBend;
        if (state.phase === 'down' && Math.abs(body.lean) >= SIDE_BEND_THRESHOLD) {
          state.direction = Math.sign(body.lean);
        }
        advancePhase(
          state,
          Math.abs(body.lean) >= SIDE_BEND_THRESHOLD,
          Math.abs(body.lean) < SIDE_BEND_THRESHOLD * 0.4,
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
      if (body) {
        advancePhase(
          tracker.squat,
          body.squatDepth >= SQUAT_DEPTH_THRESHOLD,
          body.squatDepth < SQUAT_DEPTH_THRESHOLD * 0.4,
          () => {
            tracker.movementCount = Math.min(
              targetRepetitions,
              tracker.movementCount + 1,
            );
          },
        );
      } else {
        tracker.squat.transitionFrames = 0;
      }
    }
  }

  return { movementCount: tracker.movementCount, isCalibrating };
}
