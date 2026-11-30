package com.learnhub.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnhub.domain.CourseLevel;
import com.learnhub.dto.course.CourseOutline;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Reads the course plan a model wrote and keeps what holds up: a title and modules that each have lessons.
 * Lengths are clipped to what the editor accepts; extra items are dropped.
 * Expected: {@code {"title","shortDescription","description","objectives":[…],"skills":[…],
 * "modules":[{"title","description","lessons":[{"title","summary"}]}]}}.
 */
public final class CourseOutlineParser {

    private CourseOutlineParser() {
    }

    /** @return the outline, or null when the answer has no title or no module with a lesson */
    public static CourseOutline parse(String answer, ObjectMapper json, CourseLevel level, String model) {
        JsonNode root = read(answer, json);
        if (root == null || !root.isObject()) {
            return null;
        }
        String title = text(root, "title", 200);
        List<CourseOutline.Module> modules = new ArrayList<>();
        JsonNode moduleNodes = root.path("modules");
        if (moduleNodes.isArray()) {
            for (JsonNode m : moduleNodes) {
                String moduleTitle = text(m, "title", 200);
                List<CourseOutline.Lesson> lessons = new ArrayList<>();
                JsonNode lessonNodes = m.path("lessons");
                if (lessonNodes.isArray()) {
                    for (JsonNode l : lessonNodes) {
                        String lessonTitle = l.isTextual() ? clip(l.asText(), 200) : text(l, "title", 200);
                        if (lessonTitle != null && lessons.size() < 10) {
                            lessons.add(new CourseOutline.Lesson(lessonTitle, l.isTextual() ? null : text(l, "summary", 2000)));
                        }
                    }
                }
                if (moduleTitle != null && !lessons.isEmpty() && modules.size() < 8) {
                    modules.add(new CourseOutline.Module(moduleTitle, text(m, "description", 1000), lessons));
                }
            }
        }
        if (title == null || modules.isEmpty()) {
            return null;
        }
        return new CourseOutline(title, text(root, "shortDescription", 500), text(root, "description", 5000), level,
                list(root.path("objectives"), 8, 200), list(root.path("skills"), 12, 40), modules, model);
    }

    private static List<String> list(JsonNode node, int max, int length) {
        Set<String> out = new LinkedHashSet<>();
        if (node.isArray()) {
            for (JsonNode item : node) {
                String value = item.isValueNode() ? clip(item.asText(), length) : null;
                if (value != null && out.size() < max) {
                    out.add(value);
                }
            }
        }
        return List.copyOf(out);
    }

    private static String text(JsonNode node, String field, int max) {
        JsonNode value = node.get(field);
        return value == null || !value.isValueNode() ? null : clip(value.asText(), max);
    }

    private static String clip(String value, int max) {
        if (value == null) {
            return null;
        }
        String v = value.strip().replaceAll("\\s+", " ");
        if (v.isEmpty()) {
            return null;
        }
        return v.length() <= max ? v : v.substring(0, max - 1).strip() + "…";
    }

    private static JsonNode read(String answer, ObjectMapper json) {
        if (answer == null) {
            return null;
        }
        int start = answer.indexOf('{');
        int end = answer.lastIndexOf('}');
        if (start < 0 || end <= start) {
            return null;
        }
        try {
            return json.readTree(answer.substring(start, end + 1));
        } catch (IOException e) {
            return null;
        }
    }
}
