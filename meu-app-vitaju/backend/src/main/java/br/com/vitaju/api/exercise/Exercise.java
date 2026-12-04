package br.com.vitaju.api.exercise;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "exercises")
public class Exercise {
    @Id
    @Column(length = 40)
    private String id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 250)
    private String detail;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private DifficultyLevel difficulty;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ExerciseFocus focus;

    @Column(nullable = false)
    private boolean canBeSeated;

    @Column(nullable = false)
    private boolean requiresSupport;

    @Column(nullable = false)
    private int durationMinutes;

    @Column(nullable = false)
    private boolean active;

    protected Exercise() {
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDetail() {
        return detail;
    }

    public DifficultyLevel getDifficulty() {
        return difficulty;
    }

    public ExerciseFocus getFocus() {
        return focus;
    }

    public boolean canBeSeated() {
        return canBeSeated;
    }

    public boolean requiresSupport() {
        return requiresSupport;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public boolean isActive() {
        return active;
    }
}
