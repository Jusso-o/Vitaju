import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Camera } from 'react-native-vision-camera';
import {
  Delegate,
  KnownPoseLandmarkConnections,
  RunningMode,
  usePoseDetection,
} from 'react-native-mediapipe-posedetection';
import { useCameraPermission, useCameraDevice } from 'react-native-vision-camera';
import {
  createExerciseRepetitionTracker,
  isExercisePoseCalibrating,
  processExercisePose,
} from './exerciseRepetitionTracker';

const MODEL = 'pose_landmarker_lite.task';
const DETECTOR_OPTIONS = {
  numPoses: 1,
  minPoseDetectionConfidence: 0.45,
  minPosePresenceConfidence: 0.4,
  minTrackingConfidence: 0.4,
  delegate: Delegate.CPU,
  mirrorMode: 'mirror-front-only',
  fpsMode: 10,
};
const MIN_LANDMARK_VISIBILITY = 0.25;
const POSE_STALE_TIMEOUT_MS = 1000;
const POSE_OVERLAY_UPDATE_INTERVAL_MS = 500;
const METRICS_UPDATE_INTERVAL_MS = 1000;
const SKELETON_CONNECTIONS = KnownPoseLandmarkConnections.filter(
  ([from, to]) => from >= 11 && from <= 32 && to >= 11 && to <= 32,
);

export default function PoseCapture({
  onMetricsChange,
  renderText,
  exerciseId,
  targetRepetitions,
  isActive,
  onStopped,
}) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const [posePoints, setPosePoints] = useState([]);
  const [poseVisible, setPoseVisible] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStatus, setCameraStatus] = useState('Iniciando câmera...');
  const [permissionBusy, setPermissionBusy] = useState(false);
  const poseStatusTimer = useRef(null);
  const detectedFrames = useRef(0);
  const lastOverlayUpdateAt = useRef(0);
  const lastMetricsUpdate = useRef({
    movementCount: 0,
    isCalibrating: exerciseId !== 'bracos',
    timestamp: 0,
  });
  const repetitionTracker = useRef(null);
  if (!repetitionTracker.current) {
    repetitionTracker.current = createExerciseRepetitionTracker();
  }

  const clearPoseStatus = useCallback(() => {
    if (poseStatusTimer.current !== null) {
      clearTimeout(poseStatusTimer.current);
      poseStatusTimer.current = null;
    }
    setPosePoints((points) => (points.length ? [] : points));
    setPoseVisible(false);
  }, []);

  const reportMetrics = useCallback((movementCount, frames, isCalibrating) => {
    const now = Date.now();
    const previous = lastMetricsUpdate.current;
    if (
      movementCount === previous.movementCount &&
      isCalibrating === previous.isCalibrating &&
      now - previous.timestamp < METRICS_UPDATE_INTERVAL_MS
    ) {
      return;
    }

    lastMetricsUpdate.current = { movementCount, isCalibrating, timestamp: now };
    onMetricsChange({ movementCount, detectedFrames: frames, isCalibrating });
  }, [onMetricsChange]);

  const onResults = useCallback((result, viewCoordinator) => {
    const poseResult = result.results?.[0] ?? result;
    const detectedPose = poseResult.landmarks?.[0] ?? [];
    const worldLandmarks = poseResult.worldLandmarks?.[0] ?? [];
    if (detectedPose.length < 33) {
      clearPoseStatus();
      reportMetrics(
        repetitionTracker.current.movementCount,
        detectedFrames.current,
        isExercisePoseCalibrating(
          repetitionTracker.current,
          exerciseId,
        ),
      );
      return;
    }

    detectedFrames.current += 1;
    setPoseVisible((visible) => (visible ? visible : true));
    if (poseStatusTimer.current !== null) {
      clearTimeout(poseStatusTimer.current);
    }
    poseStatusTimer.current = setTimeout(() => {
      poseStatusTimer.current = null;
      setPosePoints([]);
      setPoseVisible(false);
    }, POSE_STALE_TIMEOUT_MS);

    const tracking = processExercisePose(
      repetitionTracker.current,
      exerciseId,
      detectedPose,
      targetRepetitions,
      worldLandmarks,
    );

    const now = Date.now();
    if (now - lastOverlayUpdateAt.current >= POSE_OVERLAY_UPDATE_INTERVAL_MS) {
      lastOverlayUpdateAt.current = now;
      const frameDimensions = viewCoordinator.getFrameDims(result);
      setPosePoints(
        detectedPose.map((point, index) => (
          index < 11
            ? null
            : {
              ...point,
              ...viewCoordinator.convertPoint(frameDimensions, point),
            }
        )),
      );
    }
    reportMetrics(
      tracking.movementCount,
      detectedFrames.current,
      tracking.isCalibrating,
    );
  }, [clearPoseStatus, exerciseId, reportMetrics, targetRepetitions]);

  const onDetectionError = useCallback((error) => {
    clearPoseStatus();
    setCameraError(`A detecção de pose falhou: ${error.message}`);
  }, [clearPoseStatus]);
  const onCameraError = useCallback((error) => {
    clearPoseStatus();
    setCameraError(`A câmera falhou: ${error.message}`);
    setCameraStatus('Erro ao iniciar a câmera');
  }, [clearPoseStatus]);
  const onCameraInitialized = useCallback(() => {
    setCameraStatus('Câmera pronta; procurando o corpo');
  }, []);
  const onPreviewStarted = useCallback(() => {
    setCameraStatus('Fluxo de câmera iniciado');
  }, []);
  const onPreviewStopped = useCallback(() => {
    clearPoseStatus();
    setCameraStatus('Preview da câmera interrompida');
    onStopped();
  }, [clearPoseStatus, onStopped]);

  useEffect(() => () => {
    if (poseStatusTimer.current !== null) {
      clearTimeout(poseStatusTimer.current);
    }
  }, []);

  const poseSolution = usePoseDetection(
    { onResults, onError: onDetectionError },
    RunningMode.LIVE_STREAM,
    MODEL,
    DETECTOR_OPTIONS,
  );

  useEffect(() => {
    if (device) {
      poseSolution.cameraDeviceChangeHandler(device);
    }
  }, [device, poseSolution.cameraDeviceChangeHandler]);

  useEffect(() => {
    poseSolution.resizeModeChangeHandler('contain');
  }, [poseSolution.resizeModeChangeHandler]);

  const enableCamera = async () => {
    setPermissionBusy(true);
    setCameraError('');
    try {
      const granted = await requestPermission();
      if (!granted) {
        setCameraError('Sem permissão da câmera. Autorize o acesso nas configurações do aparelho.');
      }
    } catch (error) {
      Alert.alert('Não foi possível solicitar acesso à câmera', error.message);
    } finally {
      setPermissionBusy(false);
    }
  };

  const Txt = renderText;

  if (!hasPermission) {
    return (
      <View style={styles.centered}>
        <Txt size={16} bold>A câmera só é ativada com sua permissão.</Txt>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={permissionBusy}
          onPress={enableCamera}
          style={styles.permissionButton}
        >
          <Txt size={15} bold style={styles.permissionButtonText}>
            {permissionBusy ? 'Solicitando permissão...' : 'Permitir acesso à câmera'}
          </Txt>
        </TouchableOpacity>
        {cameraError ? <Txt size={12} style={styles.errorText}>{cameraError}</Txt> : null}
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={styles.centered}>
        <Txt size={15} bold>Câmera frontal não encontrada.</Txt>
      </View>
    );
  }

  return (
    <View style={styles.preview}>
      <Camera
        style={[StyleSheet.absoluteFill, styles.cameraPreview]}
        device={device}
        isActive={isActive}
        preview={true}
        pixelFormat="rgb"
        resizeMode="contain"
        androidPreviewViewType="texture-view"
        frameProcessor={poseSolution.frameProcessor}
        onLayout={poseSolution.cameraViewLayoutChangeHandler}
        onOutputOrientationChanged={poseSolution.cameraOrientationChangedHandler}
        onInitialized={onCameraInitialized}
        onPreviewStarted={onPreviewStarted}
        onPreviewStopped={onPreviewStopped}
        onError={onCameraError}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.poseOverlay]}>
        {SKELETON_CONNECTIONS.map(([from, to]) => {
          const start = posePoints[from];
          const end = posePoints[to];
          if (
            !start ||
            !end ||
            (start.visibility ?? start.presence ?? 1) < MIN_LANDMARK_VISIBILITY ||
            (end.visibility ?? end.presence ?? 1) < MIN_LANDMARK_VISIBILITY
          ) {
            return null;
          }
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const length = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx);
          const midpointX = (start.x + end.x) / 2;
          const midpointY = (start.y + end.y) / 2;
          return (
            <View
              key={`${from}-${to}`}
              style={[
                styles.skeletonLine,
                {
                  left: midpointX - length / 2,
                  top: midpointY - styles.skeletonLine.height / 2,
                  width: length,
                  transform: [{ rotate: `${angle}rad` }],
                },
              ]}
            />
          );
        })}
        {posePoints.map((point, index) => {
          if (
            !point ||
            index < 11 ||
            (point.visibility ?? point.presence ?? 1) < MIN_LANDMARK_VISIBILITY ||
            !Number.isFinite(point.x) ||
            !Number.isFinite(point.y)
          ) {
            return null;
          }
          return (
            <View
              key={index}
              style={[styles.skeletonPoint, { left: point.x - 4, top: point.y - 4 }]}
            />
          );
        })}
      </View>
      <View style={styles.statusPill}>
        <View style={[styles.statusDot, poseVisible ? styles.statusFound : styles.statusSearching]} />
        <Txt size={12} bold>
          {cameraStatus === 'Fluxo de câmera iniciado'
            ? poseVisible
              ? 'Quadros recebidos · corpo detectado'
              : 'Fluxo ativo · procurando corpo'
            : cameraStatus}
        </Txt>
      </View>
      {cameraError ? (
        <View style={styles.errorBanner}>
          <Txt size={12} bold style={styles.errorText}>{cameraError}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: {
    flex: 1,
    width: '100%',
    position: 'relative',
    backgroundColor: '#080C10',
  },
  cameraPreview: {
    zIndex: 0,
  },
  poseOverlay: {
    zIndex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
    backgroundColor: '#080C10',
  },
  permissionButton: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B9E58A',
  },
  permissionButtonText: {
    color: '#17221A',
  },
  statusPill: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(16, 21, 29, 0.88)',
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusFound: {
    backgroundColor: '#B9E58A',
  },
  statusSearching: {
    backgroundColor: '#F2D59A',
  },
  skeletonLine: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#B9E58A',
  },
  skeletonPoint: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F4F7F2',
    borderWidth: 1,
    borderColor: '#10151D',
  },
  errorBanner: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    padding: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 21, 29, 0.92)',
  },
  errorText: {
    color: '#F2D59A',
    textAlign: 'center',
  },
});
