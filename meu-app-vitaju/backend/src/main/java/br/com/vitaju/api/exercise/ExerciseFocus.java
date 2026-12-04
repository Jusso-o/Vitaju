package br.com.vitaju.api.exercise;

public enum ExerciseFocus {
    MOBILITY("mobilidade"),
    BALANCE("equilíbrio"),
    STRENGTH("força");

    private final String label;

    ExerciseFocus(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
