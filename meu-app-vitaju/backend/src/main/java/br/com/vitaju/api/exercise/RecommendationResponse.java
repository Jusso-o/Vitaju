package br.com.vitaju.api.exercise;

import java.util.List;

public record RecommendationResponse(
        String model,
        int trainingExamples,
        DifficultyLevel requestedDifficulty,
        PositionPreference preferredPosition,
        List<RecommendationItem> recommendations,
        String disclaimer) {
}
