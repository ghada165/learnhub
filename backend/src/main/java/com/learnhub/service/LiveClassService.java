package com.learnhub.service;

import com.learnhub.domain.Course;
import com.learnhub.domain.Enrollment;
import com.learnhub.domain.LiveClass;
import com.learnhub.domain.Role;
import com.learnhub.dto.NotificationMessage;
import com.learnhub.dto.liveclass.LiveClassDtos.LiveClassDto;
import com.learnhub.dto.liveclass.LiveClassDtos.LiveClassRequest;
import com.learnhub.exception.ApiException;
import com.learnhub.repository.CourseRepository;
import com.learnhub.repository.EnrollmentRepository;
import com.learnhub.repository.LiveClassRepository;
import com.learnhub.security.AppUserPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Classes virtuelles: the trainer schedules video sessions for a course (a Jitsi Meet room); enrolled learners are
 * notified and see them on their dashboard. The room link is only handed out to the course's trainer and learners.
 */
@Service
@Transactional
public class LiveClassService {

    static final Duration OPENS_BEFORE = Duration.ofMinutes(15);
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("EEEE d MMMM 'à' HH'h'mm", Locale.FRENCH)
            .withZone(ZoneId.of("Africa/Tunis"));
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

    private final LiveClassRepository classes;
    private final CourseRepository courses;
    private final EnrollmentRepository enrollments;
    private final CourseAccess access;
    private final RealtimeNotifier notifier;
    private final String meetingBaseUrl;
    private final SecureRandom random = new SecureRandom();

    public LiveClassService(LiveClassRepository classes, CourseRepository courses, EnrollmentRepository enrollments,
                            CourseAccess access, RealtimeNotifier notifier,
                            @Value("${app.live-classes.base-url:https://meet.jit.si}") String meetingBaseUrl) {
        this.classes = classes;
        this.courses = courses;
        this.enrollments = enrollments;
        this.access = access;
        this.notifier = notifier;
        this.meetingBaseUrl = meetingBaseUrl.replaceAll("/+$", "");
    }

    /** Upcoming sessions of a course, for its trainer or an enrolled learner. */
    @Transactional(readOnly = true)
    public List<LiveClassDto> forCourse(Long courseId, AppUserPrincipal user) {
        Course course = course(courseId);
        boolean canEdit = access.canEdit(course, user);
        if (!canEdit && !access.isEnrolled(course, user)) {
            throw ApiException.forbidden("Les classes virtuelles sont réservées aux inscrits");
        }
        return classes.upcomingForCourse(courseId, Instant.now().minus(Duration.ofHours(4))).stream()
                .filter(c -> !over(c)).map(c -> toDto(c, canEdit)).toList();
    }

    /** The next sessions of everything the user teaches or follows. */
    @Transactional(readOnly = true)
    public List<LiveClassDto> mine(AppUserPrincipal user) {
        Instant since = Instant.now().minus(Duration.ofHours(4));
        List<LiveClass> found = user.role() == Role.APPRENANT
                ? classes.upcomingForLearner(user.id(), since)
                : classes.upcomingForTrainer(user.id(), since);
        return found.stream().filter(c -> !over(c)).limit(6).map(c -> toDto(c, user.role() != Role.APPRENANT)).toList();
    }

    public LiveClassDto schedule(Long courseId, LiveClassRequest request, AppUserPrincipal user) {
        Course course = course(courseId);
        access.requireEdit(course, user);
        if (request.startsAt().isBefore(Instant.now().minus(Duration.ofMinutes(5)))) {
            throw ApiException.badRequest("Choisissez une date à venir");
        }
        LiveClass session = new LiveClass();
        session.setCourse(course);
        session.setTitle(request.title().strip());
        session.setDescription(request.description() == null || request.description().isBlank() ? null : request.description().strip());
        session.setStartsAt(request.startsAt());
        session.setDurationMinutes(request.durationMinutes());
        session.setRoom(roomName());
        classes.save(session);

        var message = NotificationMessage.of("LIVE_CLASS_SCHEDULED", "Classe virtuelle : " + session.getTitle(),
                course.getTitle() + ", " + WHEN.format(session.getStartsAt()),
                Map.of("courseId", course.getId(), "courseSlug", course.getSlug(), "liveClassId", session.getId()));
        List<String> recipients = enrollments.findByCourseId(courseId).stream().map(Enrollment::getUser).map(u -> u.getEmail()).toList();
        AfterCommit.run(() -> Thread.ofVirtual().name("live-class").start(() -> recipients.forEach(r -> notifier.notifyUser(r, message))));
        return toDto(session, true);
    }

    public void cancel(Long id, AppUserPrincipal user) {
        LiveClass session = classes.findById(id).orElseThrow(() -> ApiException.notFound("Classe virtuelle introuvable"));
        access.requireEdit(session.getCourse(), user);
        classes.delete(session);
    }

    private LiveClassDto toDto(LiveClass c, boolean canEdit) {
        Instant now = Instant.now();
        Instant end = c.getStartsAt().plus(Duration.ofMinutes(c.getDurationMinutes()));
        boolean joinable = !now.isBefore(c.getStartsAt().minus(OPENS_BEFORE)) && now.isBefore(end);
        boolean live = !now.isBefore(c.getStartsAt()) && now.isBefore(end);
        Course course = c.getCourse();
        return new LiveClassDto(c.getId(), course.getId(), course.getTitle(), course.getSlug(), c.getTitle(), c.getDescription(),
                c.getStartsAt(), c.getDurationMinutes(), meetingBaseUrl + "/" + c.getRoom(), joinable, live, canEdit);
    }

    private static boolean over(LiveClass c) {
        return Instant.now().isAfter(c.getStartsAt().plus(Duration.ofMinutes(c.getDurationMinutes())));
    }

    /** "LearnHub-" and 16 random characters: about 80 bits, not guessable. */
    private String roomName() {
        StringBuilder name = new StringBuilder("LearnHub-");
        for (int i = 0; i < 16; i++) {
            name.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return name.toString();
    }

    private Course course(Long courseId) {
        return courses.findById(courseId).orElseThrow(() -> ApiException.notFound("Cours introuvable"));
    }
}
