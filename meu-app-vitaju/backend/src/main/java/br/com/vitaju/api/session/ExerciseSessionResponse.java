package br.com.vitaju.api.session;

import java.time.Instant;

public record ExerciseSessionResponse(
        Long id,
        String exerciseId,
        String exerciseName,
        int movementCount,
        int detectedFrames,
        int durationSeconds,
        Instant startedAt) {
    public static ExerciseSessionResponse from(ExerciseSession session) {
        return new ExerciseSessionResponse(
                session.getId(),
                session.getExercise().getId(),
                session.getExercise().getName(),
                session.getMovementCount(),
                session.getDetectedFrames(),
                session.getDurationSeconds(),
                session.getStartedAt());
    }
}
