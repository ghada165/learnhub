package com.learnhub.api;

import com.learnhub.dto.AuthResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Lesson notes and similar courses (Docker required). */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = {"app.seed.enabled=false", "app.minio.endpoint=http://localhost:1"})
class LearningExtrasIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};
    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST = new ParameterizedTypeReference<>() {};

    @Autowired
    TestRestTemplate http;

    @Test
    void notesArePrivateAndFollowTheProgramme() {
        String trainer = signUp("FORMATEUR");
        String learner = signUp("APPRENANT");
        String other = signUp("APPRENANT");
        Map<String, Object> course = course(trainer, "Notes " + UUID.randomUUID(), List.of("SQL"));
        Number courseId = (Number) map(course.get("summary")).get("id");
        List<Object> lessons = list(map(list(course.get("modules")).get(0)).get("lessons"));
        Number first = (Number) map(lessons.get(0)).get("id");
        Number second = (Number) map(lessons.get(1)).get("id");

        // Not enrolled: the lesson is closed, so is its note
        assertThat(call(HttpMethod.GET, "/api/lessons/" + second + "/note", learner, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/lessons/" + second + "/study-aid", learner, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        call(HttpMethod.POST, "/api/courses/" + courseId + "/enroll", learner, null);
        call(HttpMethod.POST, "/api/courses/" + courseId + "/enroll", other, null);

        // Revision material: none yet, and a lesson this short cannot have any
        assertThat(call(HttpMethod.GET, "/api/lessons/" + first + "/study-aid", learner, null).getBody())
                .containsEntry("available", false).containsEntry("canGenerate", false);
        assertThat(call(HttpMethod.POST, "/api/lessons/" + first + "/study-aid", learner, null).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(call(HttpMethod.GET, "/api/lessons/" + first + "/note", learner, null).getBody()).containsEntry("content", "");
        call(HttpMethod.PUT, "/api/lessons/" + second + "/note", learner, Map.of("content", "[02:15] revoir les jointures"));
        Map<String, Object> saved = call(HttpMethod.PUT, "/api/lessons/" + first + "/note", learner, Map.of("content", "  Clé primaire = unique  ")).getBody();
        assertThat(saved).containsEntry("content", "Clé primaire = unique");
        assertThat(saved.get("updatedAt")).isNotNull();

        // Programme order, and private
        List<Map<String, Object>> mine = http.exchange("/api/me/notes?courseId=" + courseId, HttpMethod.GET,
                new HttpEntity<>(headers(learner)), LIST).getBody();
        assertThat(mine).extracting(n -> n.get("lessonId")).containsExactly(first.intValue(), second.intValue());
        assertThat(call(HttpMethod.GET, "/api/lessons/" + first + "/note", other, null).getBody()).containsEntry("content", "");

        // Blank deletes
        call(HttpMethod.PUT, "/api/lessons/" + first + "/note", learner, Map.of("content", " "));
        assertThat(http.exchange("/api/me/notes?courseId=" + courseId, HttpMethod.GET, new HttpEntity<>(headers(learner)), LIST)
                .getBody()).hasSize(1);
    }

    @Test
    void similarCoursesShareSkills() {
        String trainer = signUp("FORMATEUR");
        String tag = UUID.randomUUID().toString().substring(0, 6);
        Map<String, Object> sql = course(trainer, "SQL " + tag, List.of("SQL" + tag, "Jointures" + tag));
        course(trainer, "Postgres " + tag, List.of("SQL" + tag, "Jointures" + tag));
        course(trainer, "Python " + tag, List.of("SQL" + tag));
        course(trainer, "Design " + tag, List.of("Figma" + tag));

        String slug = (String) map(sql.get("summary")).get("slug");
        List<Map<String, Object>> related = http.exchange("/api/courses/" + slug + "/related", HttpMethod.GET, null, LIST).getBody();
        assertThat(related).extracting(c -> c.get("title")).startsWith("Postgres " + tag, "Python " + tag)
                .doesNotContain("SQL " + tag);
    }

    @Test
    void codeExercisesKeepTheLearnersCodeAndCompleteTheLesson() {
        String trainer = signUp("FORMATEUR");
        String learner = signUp("APPRENANT");
        Map<String, Object> course = course(trainer, "Exercices " + UUID.randomUUID(), List.of("JavaScript"));
        Number courseId = (Number) map(course.get("summary")).get("id");
        Number lesson = (Number) map(list(map(list(course.get("modules")).get(0)).get("lessons")).get(0)).get("id");

        // No exercise yet; then the trainer writes one (another trainer cannot)
        assertThat(call(HttpMethod.GET, "/api/trainer/lessons/" + lesson + "/exercise", trainer, null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        Map<String, Object> exercise = Map.of("instructions", "Écrivez double(n).", "starterCode", "function double(n) {}",
                "tests", "test('double', () => expect(double(2)).toBe(4));", "solution", "function double(n) { return n * 2; }");
        assertThat(call(HttpMethod.PUT, "/api/trainer/lessons/" + lesson + "/exercise", signUp("FORMATEUR"), exercise).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.PUT, "/api/trainer/lessons/" + lesson + "/exercise", trainer, exercise).getStatusCode()).isEqualTo(HttpStatus.OK);

        // Closed before enrolling; then the learner sees it without the solution
        assertThat(call(HttpMethod.GET, "/api/lessons/" + lesson + "/exercise", learner, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        call(HttpMethod.POST, "/api/courses/" + courseId + "/enroll", learner, null);
        Map<String, Object> mine = call(HttpMethod.GET, "/api/lessons/" + lesson + "/exercise", learner, null).getBody();
        assertThat(mine).containsEntry("exists", true).containsEntry("passed", false).containsEntry("solution", null);

        // A failing try is kept; a passing one reveals the solution and completes the lesson, and stays passed
        call(HttpMethod.PUT, "/api/lessons/" + lesson + "/exercise/submission", learner, Map.of("code", "function double(n) { return n; }", "passed", false));
        assertThat(call(HttpMethod.GET, "/api/lessons/" + lesson + "/exercise", learner, null).getBody())
                .containsEntry("myCode", "function double(n) { return n; }").containsEntry("passed", false);
        Map<String, Object> passed = call(HttpMethod.PUT, "/api/lessons/" + lesson + "/exercise/submission", learner,
                Map.of("code", "const double = (n) => n * 2;", "passed", true)).getBody();
        assertThat(passed).containsEntry("passed", true).containsEntry("solution", "function double(n) { return n * 2; }");
        assertThat(call(HttpMethod.PUT, "/api/lessons/" + lesson + "/exercise/submission", learner,
                Map.of("code", "oups", "passed", false)).getBody()).containsEntry("passed", true);
        Map<String, Object> lessonView = call(HttpMethod.GET, "/api/lessons/" + lesson, learner, null).getBody();
        assertThat(map(lessonView.get("progress")).get("completed")).isEqualTo(true);
    }

    @Test
    void aReviewedAiOutlineBecomesADraftCourse() {
        String trainer = signUp("FORMATEUR");
        Map<String, Object> outline = Map.of("title", "SQL pour débuter " + UUID.randomUUID(), "shortDescription", "Interroger une base.",
                "level", "BEGINNER", "objectives", List.of("Écrire un SELECT"), "skills", List.of("SQL"),
                "modules", List.of(
                        Map.of("title", "Les bases", "lessons", List.of(Map.of("title", "SELECT", "summary", "Lire des lignes."),
                                Map.of("title", "WHERE", "summary", "Filtrer."))),
                        Map.of("title", "Jointures", "lessons", List.of(Map.of("title", "INNER JOIN")))));

        // A learner cannot; the trainer gets a draft with the modules and lessons, the first one a free preview
        assertThat(call(HttpMethod.POST, "/api/trainer/courses/from-outline", signUp("APPRENANT"), outline).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        ResponseEntity<Map<String, Object>> created = call(HttpMethod.POST, "/api/trainer/courses/from-outline", trainer, outline);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(map(created.getBody().get("summary"))).containsEntry("status", "DRAFT").containsEntry("lessonCount", 3);
        List<Object> modules = list(created.getBody().get("modules"));
        assertThat(modules).hasSize(2);
        Map<String, Object> firstLesson = map(list(map(modules.get(0)).get("lessons")).get(0));
        assertThat(firstLesson).containsEntry("title", "SELECT").containsEntry("preview", true);
        assertThat(created.getBody().get("objectives")).isEqualTo(List.of("Écrire un SELECT"));

        // An outline without lessons is refused
        assertThat(call(HttpMethod.POST, "/api/trainer/courses/from-outline", trainer,
                Map.of("title", "Vide", "level", "BEGINNER", "modules", List.of(Map.of("title", "M", "lessons", List.of()))))
                .getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void virtualClassesAreForTheCourseLearnersOnly() {
        String trainer = signUp("FORMATEUR");
        String learner = signUp("APPRENANT");
        Map<String, Object> course = course(trainer, "Classes " + UUID.randomUUID(), List.of("Visio"));
        Number courseId = (Number) map(course.get("summary")).get("id");
        String tomorrow = java.time.Instant.now().plus(java.time.Duration.ofDays(1)).toString();

        // In the past: refused; a learner cannot schedule
        assertThat(call(HttpMethod.POST, "/api/live-classes/course/" + courseId, trainer,
                Map.of("title", "Trop tard", "startsAt", "2020-01-01T10:00:00Z", "durationMinutes", 60)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, "/api/live-classes/course/" + courseId, learner,
                Map.of("title", "Non", "startsAt", tomorrow, "durationMinutes", 60)).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<Map<String, Object>> scheduled = call(HttpMethod.POST, "/api/live-classes/course/" + courseId, trainer,
                Map.of("title", "Questions sur le module 1", "startsAt", tomorrow, "durationMinutes", 60));
        assertThat(scheduled.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat((String) scheduled.getBody().get("joinUrl")).startsWith("https://meet.jit.si/LearnHub-");
        assertThat(scheduled.getBody()).containsEntry("joinable", false);

        // Not enrolled: no link; enrolled: the session and its link, on the course and in "mine"
        assertThat(call(HttpMethod.GET, "/api/live-classes/course/" + courseId, learner, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        call(HttpMethod.POST, "/api/courses/" + courseId + "/enroll", learner, null);
        List<Map<String, Object>> mine = http.exchange("/api/live-classes/mine", HttpMethod.GET, new HttpEntity<>(headers(learner)), LIST).getBody();
        assertThat(mine).extracting(m -> m.get("title")).contains("Questions sur le module 1");
        assertThat(http.exchange("/api/live-classes/course/" + courseId, HttpMethod.GET, new HttpEntity<>(headers(learner)), LIST).getBody()).hasSize(1);

        // Cancelled by the trainer
        Number id = (Number) scheduled.getBody().get("id");
        assertThat(call(HttpMethod.DELETE, "/api/live-classes/" + id, trainer, null).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(http.exchange("/api/live-classes/course/" + courseId, HttpMethod.GET, new HttpEntity<>(headers(learner)), LIST).getBody()).isEmpty();
    }

    // ------------------------------------------------------------------ helpers

    private Map<String, Object> course(String trainer, String title, List<String> skills) {
        Map<String, Object> created = call(HttpMethod.POST, "/api/trainer/courses", trainer,
                Map.of("title", title, "level", "BEGINNER", "skills", skills)).getBody();
        Number id = (Number) map(created.get("summary")).get("id");
        Number moduleId = (Number) call(HttpMethod.POST, "/api/trainer/courses/" + id + "/modules", trainer, Map.of("title", "M")).getBody().get("id");
        call(HttpMethod.POST, "/api/trainer/modules/" + moduleId + "/lessons", trainer, Map.of("title", "L1", "type", "TEXT", "content", "x"));
        call(HttpMethod.POST, "/api/trainer/modules/" + moduleId + "/lessons", trainer, Map.of("title", "L2", "type", "TEXT", "content", "y"));
        call(HttpMethod.POST, "/api/trainer/courses/" + id + "/publish", trainer, null);
        return call(HttpMethod.GET, "/api/trainer/courses/" + id, trainer, null).getBody();
    }

    private String signUp(String role) {
        String email = role.toLowerCase() + "-" + UUID.randomUUID() + "@test.tn";
        var body = Map.of("email", email, "password", "Secret123", "firstName", "Nour", "lastName", "Amri", "role", role);
        return http.postForEntity("/api/auth/register", body, AuthResponse.class).getBody().token();
    }

    private HttpHeaders headers(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return headers;
    }

    private ResponseEntity<Map<String, Object>> call(HttpMethod method, String url, String token, Object body) {
        return http.exchange(url, method, new HttpEntity<>(body, headers(token)), JSON);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object value) {
        return (Map<String, Object>) value;
    }

    @SuppressWarnings("unchecked")
    private static List<Object> list(Object value) {
        return (List<Object>) value;
    }
}
