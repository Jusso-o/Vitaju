package br.com.vitaju.api.progress;

import br.com.vitaju.api.session.ExerciseSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProgressService {
    private static final long POINTS_PER_SESSION = 20;

    private final ExerciseSessionRepository sessionRepository;

    public ProgressService(ExerciseSessionRepository sessionRepository) {
        this.sessionRepository = sessionRepository;
    }

    @Transactional(readOnly = true)
    public ProgressResponse getProgress(Long userId) {
        long completedSessions = sessionRepository.countByUser_Id(userId);
        return new ProgressResponse(
                completedSessions,
                completedSessions * POINTS_PER_SESSION,
                completedSessions >= 1,
                completedSessions >= 3);
    }
}
