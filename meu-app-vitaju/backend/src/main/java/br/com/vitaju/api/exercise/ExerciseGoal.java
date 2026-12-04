package br.com.vitaju.api.exercise;

public enum ExerciseGoal {
    MOBILITY("mobilidade"),
    BALANCE("equilíbrio"),
    STRENGTH("força"),
    GENERAL_ACTIVITY("manter-se ativo");

    private final String label;

    ExerciseGoal(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
