package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserPreferenceService {
    private final AccountRepository accountRepository;
    private final UserPreferenceRepository preferenceRepository;

    public UserPreferenceService(
            AccountRepository accountRepository,
            UserPreferenceRepository preferenceRepository) {
        this.accountRepository = accountRepository;
        this.preferenceRepository = preferenceRepository;
    }

    @Transactional(readOnly = true)
    public UserPreferenceResponse get(Long userId) {
        return UserPreferenceResponse.from(findPreference(userId));
    }

    @Transactional
    public UserPreferenceResponse update(Long userId, UserPreferenceRequest request) {
        UserPreference preference = preferenceRepository.findByUser_Id(userId)
                .orElseGet(() -> new UserPreference(
                        accountRepository.findById(userId)
                                .orElseThrow(() -> new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Conta não encontrada.")),
                        DifficultyLevel.MEDIUM,
                        PositionPreference.SEATED,
                        ExerciseGoal.GENERAL_ACTIVITY));
        ExerciseGoal goal = request.exerciseGoal() == null
                ? preference.getExerciseGoal()
                : request.exerciseGoal();
        preference.update(request.targetDifficulty(), request.preferredPosition(), goal);
        return UserPreferenceResponse.from(preferenceRepository.save(preference));
    }

    private UserPreference findPreference(Long userId) {
        return preferenceRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Preferências não encontradas."));
    }
}
