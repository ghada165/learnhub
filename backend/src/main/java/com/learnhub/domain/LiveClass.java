package com.learnhub.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.Instant;

/**
 * A scheduled video session of a course (a Jitsi Meet room). {@code room} is a long random name: only the
 * course's trainer and learners get it, through the API.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "live_classes")
public class LiveClass extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Course course;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 2_000)
    private String description;

    @Column(nullable = false)
    private Instant startsAt;

    @Column(nullable = false)
    private int durationMinutes;

    @Column(nullable = false, length = 120, unique = true)
    private String room;
}
