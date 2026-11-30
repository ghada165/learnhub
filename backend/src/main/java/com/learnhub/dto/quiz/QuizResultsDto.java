package com.learnhub.dto.quiz;

import java.util.List;

/**
 * Results of a quiz for its trainer.
 *
 * @param averagePercentage average of graded attempts, null when none
 * @param passRate          share of learners who passed at least once (0 to 100), null when none
 */
public record QuizResultsDto(
        Long quizId,
        String title,
        Long courseId,
        String courseTitle,
        int passingScore,
        int attemptCount,
        int learnerCount,
        Double averagePercentage,
        Double passRate,
        List<QuestionStat> questions,
        List<LearnerAttempt> attempts
) {
    /**
     * Item analysis of one question.
     *
     * @param successRate    share of graded answers that were correct (0 to 100), null when none
     * @param answered       how many graded attempts answered it
     * @param choices        each choice with how often it was picked
     * @param discrimination success in the better half of attempts minus success in the weaker half (-1 to 1),
     *                       null under 6 attempts: low or negative means the question does not separate those who
     *                       know from those who don't (often an ambiguous wording)
     * @param flags          TOO_EASY, TOO_HARD, STRONG_DISTRACTOR (a wrong answer picked more than the right one),
     *                       NOT_DISCRIMINATING
     */
    public record QuestionStat(Long questionId, String text, Double successRate, int answered, List<ChoiceStat> choices,
                               Double discrimination, List<String> flags) {}

    public record ChoiceStat(Long choiceId, String text, boolean correct, int picked) {}

    public record LearnerAttempt(String learnerName, String learnerEmail, AttemptSummaryDto attempt) {}
}
