package br.com.vitaju.api.exercise;

import br.com.vitaju.api.account.UserPreference;
import br.com.vitaju.api.account.UserPreferenceRepository;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RecommendationService {
    private static final int MAX_RECOMMENDATIONS = 3;

    private final ExerciseRepository exerciseRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ExerciseRecommendationModel recommendationModel;

    public RecommendationService(
            ExerciseRepository exerciseRepository,
            UserPreferenceRepository preferenceRepository,
            ExerciseRecommendationModel recommendationModel) {
        this.exerciseRepository = exerciseRepository;
        this.preferenceRepository = preferenceRepository;
        this.recommendationModel = recommendationModel;
    }

    @Transactional(readOnly = true)
    public RecommendationResponse recommend(Long userId) {
        UserPreference preference = preferenceRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Preferências não encontradas."));

        List<RecommendationItem> recommendations = exerciseRepository.findAllByActiveTrueOrderByIdAsc()
                .stream()
                .map(exercise -> score(exercise, preference))
                .sorted(Comparator.comparingDouble(ScoredExercise::suitabilityScore)
                        .reversed()
                        .thenComparing(item -> item.exercise().getId()))
                .limit(MAX_RECOMMENDATIONS)
                .map(item -> toRecommendation(item, preference))
                .toList();

        if (recommendations.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "O catálogo de exercícios está vazio.");
        }

        return new RecommendationResponse(
                "vitaju-curated-logistic-regression-v1",
                recommendationModel.trainingExampleCount(),
                preference.getTargetDifficulty(),
                preference.getPreferredPosition(),
                recommendations,
                "Níveis descrevem a complexidade do app, não intensidade ou indicação clínica. "
                        + "Faça apenas movimentos confortáveis e procure orientação profissional quando necessário.");
    }

    private ScoredExercise score(Exercise exercise, UserPreference preference) {
        double suitabilityScore = recommendationModel.suitabilityScore(
                preference.getTargetDifficulty(),
                preference.getPreferredPosition(),
                preference.getExerciseGoal(),
                exercise.getDifficulty(),
                exercise.getFocus(),
                exercise.canBeSeated(),
                exercise.requiresSupport());
        return new ScoredExercise(exercise, suitabilityScore);
    }

    private RecommendationItem toRecommendation(ScoredExercise scored, UserPreference preference) {
        Exercise exercise = scored.exercise();
        String levelReason = exercise.getDifficulty() == preference.getTargetDifficulty()
                ? "Está alinhado ao nível escolhido."
                : "Fica próximo do nível escolhido.";
        String positionReason = preference.getPreferredPosition() == PositionPreference.SEATED
                ? (exercise.canBeSeated() ? " Pode ser feito sentado." : " Requer ficar em pé.")
                : (exercise.requiresSupport() ? " Faça com apoio firme por perto." : " Pode ser feito em pé.");
        String goalReason = preference.getExerciseGoal() == ExerciseGoal.GENERAL_ACTIVITY
                || preference.getExerciseGoal().name().equals(exercise.getFocus().name())
                ? " Contribui para " + preference.getExerciseGoal().label() + "."
                : " O foco principal é " + exercise.getFocus().label() + ".";
        return new RecommendationItem(
                exercise.getId(),
                exercise.getName(),
                exercise.getDetail(),
                exercise.getDifficulty(),
                Math.round(scored.suitabilityScore() * 1000.0) / 1000.0,
                levelReason + positionReason + goalReason);
    }

    private record ScoredExercise(Exercise exercise, double suitabilityScore) {
    }
}
