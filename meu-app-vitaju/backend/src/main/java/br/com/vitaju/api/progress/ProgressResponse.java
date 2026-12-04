package br.com.vitaju.api.progress;

public record ProgressResponse(
        long completedSessions,
        long experiencePoints,
        boolean firstSessionUnlocked,
        boolean consistencyUnlocked) {
}
