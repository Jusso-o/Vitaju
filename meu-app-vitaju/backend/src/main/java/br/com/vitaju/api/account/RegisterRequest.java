package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Size(max = 80) String displayName,
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 72) String password,
        DifficultyLevel targetDifficulty,
        PositionPreference preferredPosition,
        ExerciseGoal exerciseGoal) {
}
