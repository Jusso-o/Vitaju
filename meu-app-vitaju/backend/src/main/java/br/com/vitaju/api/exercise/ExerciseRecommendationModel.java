package br.com.vitaju.api.exercise;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

@Component
public class ExerciseRecommendationModel {
    private static final String TRAINING_RESOURCE = "ai/exercise-recommendation-training.csv";
    private static final String TRAINING_HEADER =
            "exercise_id,exercise_focus,target_difficulty,preferred_position,exercise_difficulty,can_be_seated,requires_support,recommended";
    private static final int EPOCHS = 3000;
    private static final double LEARNING_RATE = 0.1;
    private static final double L2_REGULARIZATION = 0.01;

    private final double[] weights;
    private final int trainingExampleCount;

    public ExerciseRecommendationModel() {
        List<TrainingExample> examples = loadTrainingExamples();
        if (examples.isEmpty()) {
            throw new IllegalStateException("O conjunto de treino da recomendação está vazio.");
        }
        trainingExampleCount = examples.size();
        weights = train(examples);
    }

    double suitabilityScore(
            DifficultyLevel targetDifficulty,
            PositionPreference preferredPosition,
            ExerciseGoal targetGoal,
            DifficultyLevel exerciseDifficulty,
            ExerciseFocus exerciseFocus,
            boolean canBeSeated,
            boolean requiresSupport) {
        double[] input = features(
                targetDifficulty,
                preferredPosition,
                targetGoal,
                exerciseDifficulty,
                exerciseFocus,
                canBeSeated,
                requiresSupport);
        double logit = 0;
        for (int index = 0; index < weights.length; index++) {
            logit += weights[index] * input[index];
        }
        return sigmoid(logit);
    }

    int trainingExampleCount() {
        return trainingExampleCount;
    }

    private static List<TrainingExample> loadTrainingExamples() {
        List<CuratedExample> curatedExamples = loadCuratedExamples();
        List<TrainingExample> examples = new ArrayList<>();
        for (CuratedExample curatedExample : curatedExamples) {
            for (ExerciseGoal targetGoal : ExerciseGoal.values()) {
                boolean goalMatches = targetGoal == ExerciseGoal.GENERAL_ACTIVITY
                        || targetGoal.name().equals(curatedExample.exerciseFocus().name());
                int label = curatedExample.recommended() == 1 && goalMatches ? 1 : 0;
                examples.add(new TrainingExample(
                        targetGoal,
                        curatedExample.targetDifficulty(),
                        curatedExample.preferredPosition(),
                        curatedExample.exerciseDifficulty(),
                        curatedExample.exerciseFocus(),
                        curatedExample.canBeSeated(),
                        curatedExample.requiresSupport(),
                        label));
            }
        }
        return examples;
    }

    private static List<CuratedExample> loadCuratedExamples() {
        List<CuratedExample> examples = new ArrayList<>();
        try (var reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource(TRAINING_RESOURCE).getInputStream(),
                StandardCharsets.UTF_8))) {
            String header = reader.readLine();
            if (!TRAINING_HEADER.equals(header)) {
                throw new IllegalStateException("O cabeçalho do arquivo de treino da recomendação é inválido.");
            }

            String line;
            int lineNumber = 1;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                String[] columns = line.split(",", -1);
                if (columns.length != 8) {
                    throw new IllegalStateException(
                            "Linha inválida no arquivo de treino da recomendação: " + lineNumber);
                }
                try {
                    if (columns[0].isBlank()) {
                        throw new IllegalArgumentException("Identificador de exercício ausente.");
                    }
                    examples.add(new CuratedExample(
                            ExerciseFocus.valueOf(columns[1].trim()),
                            DifficultyLevel.valueOf(columns[2].trim()),
                            PositionPreference.valueOf(columns[3].trim()),
                            DifficultyLevel.valueOf(columns[4].trim()),
                            parseBoolean(columns[5], lineNumber),
                            parseBoolean(columns[6], lineNumber),
                            parseLabel(columns[7], lineNumber)));
                } catch (IllegalArgumentException error) {
                    throw new IllegalStateException(
                            "Valor inválido no arquivo de treino da recomendação, linha " + lineNumber,
                            error);
                }
            }
        } catch (IOException error) {
            throw new IllegalStateException(
                    "Não foi possível carregar o arquivo de treino da recomendação.",
                    error);
        }
        return examples;
    }

    private static boolean parseBoolean(String value, int lineNumber) {
        return switch (value.trim()) {
            case "true" -> true;
            case "false" -> false;
            default -> throw new IllegalArgumentException(
                    "Booleano inválido na linha " + lineNumber);
        };
    }

    private static int parseLabel(String value, int lineNumber) {
        int label = Integer.parseInt(value.trim());
        if (label != 0 && label != 1) {
            throw new IllegalArgumentException("Rótulo inválido na linha " + lineNumber);
        }
        return label;
    }

    private static double[] train(List<TrainingExample> examples) {
        double[] weights = new double[4];
        for (int epoch = 0; epoch < EPOCHS; epoch++) {
            double[] gradients = new double[weights.length];
            for (TrainingExample example : examples) {
                double[] input = features(
                        example.targetDifficulty(),
                        example.preferredPosition(),
                        example.targetGoal(),
                        example.exerciseDifficulty(),
                        example.exerciseFocus(),
                        example.canBeSeated(),
                        example.requiresSupport());
                double prediction = sigmoid(dot(weights, input));
                double error = prediction - example.recommended();
                for (int index = 0; index < gradients.length; index++) {
                    gradients[index] += error * input[index];
                }
            }

            for (int index = 0; index < weights.length; index++) {
                double gradient = gradients[index] / examples.size();
                if (index > 0) {
                    gradient += L2_REGULARIZATION * weights[index];
                }
                weights[index] -= LEARNING_RATE * gradient;
            }
        }
        return weights;
    }

    private static double[] features(
            DifficultyLevel targetDifficulty,
            PositionPreference preferredPosition,
            ExerciseGoal targetGoal,
            DifficultyLevel exerciseDifficulty,
            ExerciseFocus exerciseFocus,
            boolean canBeSeated,
            boolean requiresSupport) {
        double difficultySimilarity = 1 - (
                Math.abs(exerciseDifficulty.value() - targetDifficulty.value()) / 2.0);
        boolean positionMatches = preferredPosition == PositionPreference.SEATED
                ? canBeSeated
                : requiresSupport;
        boolean goalMatches = targetGoal == ExerciseGoal.GENERAL_ACTIVITY
                || targetGoal.name().equals(exerciseFocus.name());
        return new double[] {
                1,
                difficultySimilarity,
                positionMatches ? 1 : 0,
                goalMatches ? 1 : 0
        };
    }

    private static double dot(double[] first, double[] second) {
        double result = 0;
        for (int index = 0; index < first.length; index++) {
            result += first[index] * second[index];
        }
        return result;
    }

    private static double sigmoid(double value) {
        double boundedValue = Math.max(-30, Math.min(30, value));
        return 1 / (1 + Math.exp(-boundedValue));
    }

    private record CuratedExample(
            ExerciseFocus exerciseFocus,
            DifficultyLevel targetDifficulty,
            PositionPreference preferredPosition,
            DifficultyLevel exerciseDifficulty,
            boolean canBeSeated,
            boolean requiresSupport,
            int recommended) {
    }

    private record TrainingExample(
            ExerciseGoal targetGoal,
            DifficultyLevel targetDifficulty,
            PositionPreference preferredPosition,
            DifficultyLevel exerciseDifficulty,
            ExerciseFocus exerciseFocus,
            boolean canBeSeated,
            boolean requiresSupport,
            int recommended) {
    }
}
