package br.com.vitaju.api.exercise;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class ExerciseRecommendationModelTest {
    private final ExerciseRecommendationModel model = new ExerciseRecommendationModel();

    @Test
    void trainsFromCuratedExamplesAndRanksCompatibleExercisesHigher() {
        assertEquals(120, model.trainingExampleCount());

        double seatedArmScore = model.suitabilityScore(
                DifficultyLevel.EASY,
                PositionPreference.SEATED,
                ExerciseGoal.GENERAL_ACTIVITY,
                DifficultyLevel.EASY,
                ExerciseFocus.MOBILITY,
                true,
                false);
        double unsupportedLegScore = model.suitabilityScore(
                DifficultyLevel.EASY,
                PositionPreference.SEATED,
                ExerciseGoal.GENERAL_ACTIVITY,
                DifficultyLevel.HARD,
                ExerciseFocus.STRENGTH,
                false,
                true);
        double supportedHardExerciseScore = model.suitabilityScore(
                DifficultyLevel.HARD,
                PositionPreference.SUPPORTED_STANDING,
                ExerciseGoal.GENERAL_ACTIVITY,
                DifficultyLevel.HARD,
                ExerciseFocus.STRENGTH,
                false,
                true);
        double seatedArmForHardStandingScore = model.suitabilityScore(
                DifficultyLevel.HARD,
                PositionPreference.SUPPORTED_STANDING,
                ExerciseGoal.GENERAL_ACTIVITY,
                DifficultyLevel.EASY,
                ExerciseFocus.MOBILITY,
                true,
                false);
        double matchingMobilityScore = model.suitabilityScore(
                DifficultyLevel.MEDIUM,
                PositionPreference.SUPPORTED_STANDING,
                ExerciseGoal.MOBILITY,
                DifficultyLevel.MEDIUM,
                ExerciseFocus.MOBILITY,
                false,
                true);
        double nonMatchingMobilityScore = model.suitabilityScore(
                DifficultyLevel.MEDIUM,
                PositionPreference.SUPPORTED_STANDING,
                ExerciseGoal.MOBILITY,
                DifficultyLevel.MEDIUM,
                ExerciseFocus.BALANCE,
                false,
                true);

        assertTrue(seatedArmScore > unsupportedLegScore);
        assertTrue(supportedHardExerciseScore > seatedArmForHardStandingScore);
        assertTrue(matchingMobilityScore > nonMatchingMobilityScore);
        assertTrue(seatedArmScore >= 0 && seatedArmScore <= 1);
        assertTrue(supportedHardExerciseScore >= 0 && supportedHardExerciseScore <= 1);
    }
}
