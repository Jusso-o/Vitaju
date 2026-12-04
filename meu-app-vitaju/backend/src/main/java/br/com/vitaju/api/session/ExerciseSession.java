package br.com.vitaju.api.session;

import br.com.vitaju.api.account.Account;
import br.com.vitaju.api.exercise.Exercise;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "exercise_sessions")
public class ExerciseSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private Account user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;

    @Column(nullable = false)
    private int movementCount;

    @Column(nullable = false)
    private int detectedFrames;

    @Column(nullable = false)
    private int durationSeconds;

    @Column(nullable = false)
    private Instant startedAt;

    protected ExerciseSession() {
    }

    public ExerciseSession(
            Account user,
            Exercise exercise,
            int movementCount,
            int detectedFrames,
            int durationSeconds,
            Instant startedAt) {
        this.user = user;
        this.exercise = exercise;
        this.movementCount = movementCount;
        this.detectedFrames = detectedFrames;
        this.durationSeconds = durationSeconds;
        this.startedAt = startedAt;
    }

    public Long getId() {
        return id;
    }

    public Account getUser() {
        return user;
    }

    public Exercise getExercise() {
        return exercise;
    }

    public int getMovementCount() {
        return movementCount;
    }

    public int getDetectedFrames() {
        return detectedFrames;
    }

    public int getDurationSeconds() {
        return durationSeconds;
    }

    public Instant getStartedAt() {
        return startedAt;
    }
}
