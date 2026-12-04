package br.com.vitaju.api.exercise;

public record RecommendationItem(
        String exerciseId,
        String name,
        String detail,
        DifficultyLevel difficulty,
        double suitabilityScore,
        String rationale) {
}
