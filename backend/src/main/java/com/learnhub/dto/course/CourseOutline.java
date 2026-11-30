package com.learnhub.dto.course;

import com.learnhub.domain.CourseLevel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * The plan of a course written by the AI from a topic: proposed to the trainer, edited, then turned into a draft course.
 * Nothing is saved until the trainer asks to create the course.
 */
public record CourseOutline(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 500) String shortDescription,
        @Size(max = 5000) String description,
        @NotNull CourseLevel level,
        @Size(max = 8) List<@NotBlank @Size(max = 200) String> objectives,
        @Size(max = 12) List<@NotBlank @Size(max = 40) String> skills,
        @NotEmpty @Size(max = 8) List<@Valid Module> modules,
        String model
) {

    public record Module(@NotBlank @Size(max = 200) String title, @Size(max = 1000) String description,
                         @NotEmpty @Size(max = 10) List<@Valid Lesson> lessons) {}

    /** {@code summary}: what the lesson covers, the starting text of the lesson the trainer then writes. */
    public record Lesson(@NotBlank @Size(max = 200) String title, @Size(max = 2000) String summary) {}

    /** What the trainer asks for. */
    public record Request(@NotBlank @Size(max = 200) String topic, @Size(max = 300) String audience, @NotNull CourseLevel level,
                          @NotNull @Min(2) @Max(6) Integer modules, @Size(max = 500) String notes) {}
}
