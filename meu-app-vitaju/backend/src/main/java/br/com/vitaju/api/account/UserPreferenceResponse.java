package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;

public record UserPreferenceResponse(
        DifficultyLevel targetDifficulty,
        PositionPreference preferredPosition,
        ExerciseGoal exerciseGoal) {
    public static UserPreferenceResponse from(UserPreference preference) {
        return new UserPreferenceResponse(
                preference.getTargetDifficulty(),
                preference.getPreferredPosition(),
                preference.getExerciseGoal());
    }
}
