import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

const videoSources = {
  bracos: require('../assets/videos/01_elevacao_bracos.mp4'),
  inclinacao_lateral: require('../assets/videos/02_inclinacao_lateral.mp4'),
  marcha: require('../assets/videos/03_marcha_no_lugar.mp4'),
  elevacao_lateral_perna: require('../assets/videos/04_elevacao_lateral_perna.mp4'),
  agachamento_parcial: require('../assets/videos/05_agachamento_parcial.mp4'),
};

export default function ExerciseVideoGuide({
  exerciseId,
  exerciseName,
  movementCount,
  targetRepetitions,
  currentSet = 1,
  totalSets = 3,
  isResting = false,
}) {
  const player = useVideoPlayer(videoSources[exerciseId], (videoPlayer) => {
    videoPlayer.loop = true;
    videoPlayer.muted = true;
  });
  const repetitions = Math.min(movementCount, targetRepetitions);
  const remaining = Math.max(0, targetRepetitions - repetitions);
  const progress = targetRepetitions > 0
    ? `${(repetitions / targetRepetitions) * 100}%`
    : '0%';

  useEffect(() => {
    player.play();
    return () => player.pause();
  }, [player]);

  return (
    <View
      pointerEvents="box-none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Série ${currentSet} de ${totalSets}. Vídeo de exemplo: ${exerciseName}. Faltam ${remaining} repetições.`}
      style={styles.panel}
    >
      <Text style={styles.label}>
        {isResting
          ? `PAUSA · SÉRIE ${currentSet}/${totalSets}`
          : `SÉRIE ${currentSet}/${totalSets}`}
      </Text>
      <VideoView
        player={player}
        style={styles.video}
        nativeControls={false}
        contentFit="contain"
        surfaceType="textureView"
        pointerEvents="none"
        accessibilityLabel={`Demonstração de ${exerciseName}`}
      />
      <View style={styles.repetitionRow}>
        <Text style={styles.remainingCount}>{remaining}</Text>
        <View>
          <Text style={styles.remainingLabel}>FALTAM</Text>
          <Text style={styles.totalLabel}>
            {repetitions} de {targetRepetitions}
          </Text>
        </View>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: progress }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    zIndex: 5,
    right: 8,
    bottom: 8,
    width: 166,
    height: 344,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(185, 229, 138, 0.8)',
    backgroundColor: 'rgba(16, 21, 29, 0.94)',
  },
  label: {
    color: '#B9E58A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  video: {
    width: 144,
    height: 256,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
  },
  repetitionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  remainingCount: {
    color: '#B9E58A',
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 30,
  },
  remainingLabel: {
    color: '#F4F7F2',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  totalLabel: {
    color: '#AFBBC2',
    fontSize: 10,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#303D49',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#B9E58A',
  },
});
