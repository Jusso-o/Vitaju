package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "user_preferences")
public class UserPreference {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private Account user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private DifficultyLevel targetDifficulty;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private PositionPreference preferredPosition;

    @Enumerated(EnumType.STRING)
    @Column(name = "exercise_goal", nullable = false, length = 20)
    private ExerciseGoal exerciseGoal;

    @Column(nullable = false)
    private Instant updatedAt;

    protected UserPreference() {
    }

    public UserPreference(
            Account user,
            DifficultyLevel targetDifficulty,
            PositionPreference preferredPosition,
            ExerciseGoal exerciseGoal) {
        this.user = user;
        this.targetDifficulty = targetDifficulty;
        this.preferredPosition = preferredPosition;
        this.exerciseGoal = exerciseGoal;
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public Account getUser() {
        return user;
    }

    public DifficultyLevel getTargetDifficulty() {
        return targetDifficulty;
    }

    public PositionPreference getPreferredPosition() {
        return preferredPosition;
    }

    public ExerciseGoal getExerciseGoal() {
        return exerciseGoal;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void update(
            DifficultyLevel difficulty,
            PositionPreference position,
            ExerciseGoal goal) {
        this.targetDifficulty = difficulty;
        this.preferredPosition = position;
        this.exerciseGoal = goal;
        this.updatedAt = Instant.now();
    }
}
