package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;
import jakarta.validation.constraints.NotNull;

public record UserPreferenceRequest(
        @NotNull DifficultyLevel targetDifficulty,
        @NotNull PositionPreference preferredPosition,
        ExerciseGoal exerciseGoal) {
}
