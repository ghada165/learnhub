package com.learnhub.dto.liveclass;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Scheduled video sessions of a course. */
public final class LiveClassDtos {

    private LiveClassDtos() {
    }

    public record LiveClassRequest(@NotBlank @Size(max = 200) String title, @Size(max = 2000) String description,
                                   @NotNull Instant startsAt, @NotNull @Min(15) @Max(240) Integer durationMinutes) {}

    /**
     * {@code joinUrl}: the video room, given to the course's trainer and learners only. {@code joinable}: from 15
     * minutes before the start to the end. {@code live}: started and not over.
     */
    public record LiveClassDto(Long id, Long courseId, String courseTitle, String courseSlug, String title, String description,
                               Instant startsAt, int durationMinutes, String joinUrl, boolean joinable, boolean live, boolean canEdit) {}
}
