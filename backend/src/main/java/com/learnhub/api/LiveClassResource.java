package com.learnhub.api;

import com.learnhub.dto.liveclass.LiveClassDtos.LiveClassDto;
import com.learnhub.dto.liveclass.LiveClassDtos.LiveClassRequest;
import com.learnhub.security.CurrentUser;
import com.learnhub.service.LiveClassService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Scheduled video sessions.
 * <pre>
 * GET    /api/live-classes/mine                  my next sessions (taught or followed)
 * GET    /api/live-classes/course/{courseId}     upcoming sessions of a course (its trainer or a learner)
 * POST   /api/live-classes/course/{courseId}     schedule one (the course's trainer); learners are notified
 * DELETE /api/live-classes/{id}                  cancel
 * </pre>
 */
@Component
@Path("/live-classes")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class LiveClassResource {

    private final LiveClassService liveClasses;
    private final CurrentUser currentUser;

    public LiveClassResource(LiveClassService liveClasses, CurrentUser currentUser) {
        this.liveClasses = liveClasses;
        this.currentUser = currentUser;
    }

    @GET
    @Path("/mine")
    public List<LiveClassDto> mine() {
        return liveClasses.mine(currentUser.get());
    }

    @GET
    @Path("/course/{courseId}")
    public List<LiveClassDto> forCourse(@PathParam("courseId") Long courseId) {
        return liveClasses.forCourse(courseId, currentUser.get());
    }

    @POST
    @Path("/course/{courseId}")
    @RolesAllowed({"FORMATEUR", "ADMIN"})
    public Response schedule(@PathParam("courseId") Long courseId, @Valid @NotNull LiveClassRequest request) {
        return Response.status(Response.Status.CREATED).entity(liveClasses.schedule(courseId, request, currentUser.get())).build();
    }

    @DELETE
    @Path("/{id}")
    @RolesAllowed({"FORMATEUR", "ADMIN"})
    public Response cancel(@PathParam("id") Long id) {
        liveClasses.cancel(id, currentUser.get());
        return Response.noContent().build();
    }
}
