package com.learnhub.repository;

import com.learnhub.domain.LiveClass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface LiveClassRepository extends JpaRepository<LiveClass, Long> {

    /** Sessions of a course not over yet (ending after {@code since}), soonest first. */
    @Query("select c from LiveClass c where c.course.id = :courseId and c.startsAt > :since order by c.startsAt")
    List<LiveClass> upcomingForCourse(@Param("courseId") Long courseId, @Param("since") Instant since);

    /** Sessions of the courses a learner is enrolled in. */
    @Query("select c from LiveClass c where c.startsAt > :since and c.course.id in "
            + "(select e.course.id from Enrollment e where e.user.id = :userId) order by c.startsAt")
    List<LiveClass> upcomingForLearner(@Param("userId") Long userId, @Param("since") Instant since);

    /** Sessions of a trainer's courses. */
    @Query("select c from LiveClass c where c.startsAt > :since and c.course.trainer.id = :trainerId order by c.startsAt")
    List<LiveClass> upcomingForTrainer(@Param("trainerId") Long trainerId, @Param("since") Instant since);
}
