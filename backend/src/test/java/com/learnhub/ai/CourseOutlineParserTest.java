package com.learnhub.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnhub.domain.CourseLevel;
import com.learnhub.dto.course.CourseOutline;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CourseOutlineParserTest {

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void keepsModulesThatHaveLessonsAndClipsTheRest() {
        String answer = """
                Voici le plan :
                {"title": "  SQL pour débuter ", "shortDescription": "Interroger une base.",
                 "objectives": ["Écrire un SELECT", "Écrire un SELECT", "Joindre deux tables"], "skills": ["SQL"],
                 "modules": [
                   {"title": "Les bases", "lessons": [{"title": "SELECT", "summary": "Lire des lignes."}, "WHERE"]},
                   {"title": "Vide", "lessons": []},
                   {"title": "Jointures", "description": "Relier des tables", "lessons": [{"title": "INNER JOIN"}]}
                 ]}""";

        CourseOutline outline = CourseOutlineParser.parse(answer, json, CourseLevel.BEGINNER, "test");

        assertThat(outline.title()).isEqualTo("SQL pour débuter");
        assertThat(outline.objectives()).containsExactly("Écrire un SELECT", "Joindre deux tables");
        assertThat(outline.modules()).extracting(CourseOutline.Module::title).containsExactly("Les bases", "Jointures");
        assertThat(outline.modules().get(0).lessons()).extracting(CourseOutline.Lesson::title).containsExactly("SELECT", "WHERE");
        assertThat(outline.level()).isEqualTo(CourseLevel.BEGINNER);
    }

    @Test
    void rejectsAnAnswerWithoutAUsablePlan() {
        assertThat(CourseOutlineParser.parse("désolé", json, CourseLevel.BEGINNER, "test")).isNull();
        assertThat(CourseOutlineParser.parse("{\"title\": \"X\", \"modules\": []}", json, CourseLevel.BEGINNER, "test")).isNull();
    }
}
