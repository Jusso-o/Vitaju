package br.com.vitaju.api.session;

import br.com.vitaju.api.account.Account;
import br.com.vitaju.api.account.AccountRepository;
import br.com.vitaju.api.exercise.Exercise;
import br.com.vitaju.api.exercise.ExerciseRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExerciseSessionService {
    private final ExerciseSessionRepository sessionRepository;
    private final AccountRepository accountRepository;
    private final ExerciseRepository exerciseRepository;

    public ExerciseSessionService(
            ExerciseSessionRepository sessionRepository,
            AccountRepository accountRepository,
            ExerciseRepository exerciseRepository) {
        this.sessionRepository = sessionRepository;
        this.accountRepository = accountRepository;
        this.exerciseRepository = exerciseRepository;
    }

    @Transactional
    public ExerciseSessionResponse create(Long userId, CreateExerciseSessionRequest request) {
        Account user = accountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Conta não encontrada."));
        Exercise exercise = exerciseRepository.findById(request.exerciseId())
                .filter(Exercise::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exercício inválido."));
        ExerciseSession saved = sessionRepository.save(new ExerciseSession(
                user,
                exercise,
                request.movementCount(),
                request.detectedFrames(),
                request.durationSeconds(),
                request.startedAt()));
        return ExerciseSessionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> listRecent(Long userId) {
        return sessionRepository.findTop50ByUser_IdOrderByStartedAtDesc(userId)
                .stream()
                .map(ExerciseSessionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<ExerciseSessionResponse> getById(Long userId, Long sessionId) {
        return sessionRepository.findByIdAndUser_Id(sessionId, userId)
                .map(ExerciseSessionResponse::from);
    }
}
