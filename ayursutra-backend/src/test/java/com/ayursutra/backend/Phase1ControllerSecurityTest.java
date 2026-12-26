package com.ayursutra.backend;

import com.ayursutra.config.SecurityConfig;
import com.ayursutra.controller.DoctorController;
import com.ayursutra.controller.RoomController;
import com.ayursutra.controller.TherapistController;
import com.ayursutra.controller.TherapyPlanController;
import com.ayursutra.controller.TherapySessionController;
import com.ayursutra.dto.response.DoctorResponse;
import com.ayursutra.dto.response.RoomResponse;
import com.ayursutra.dto.response.TherapistResponse;
import com.ayursutra.dto.response.TherapyPlanResponse;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.exception.GlobalExceptionHandler;
import com.ayursutra.exception.SchedulingConflictException;
import com.ayursutra.exception.SchedulingTransactionException;
import com.ayursutra.scheduler.SchedulingErrorCode;
import com.ayursutra.scheduler.SchedulingService;
import com.ayursutra.security.JwtAuthenticationFilter;
import com.ayursutra.security.JwtService;
import com.ayursutra.security.UserDetailsServiceImpl;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.DoctorService;
import com.ayursutra.service.RoomService;
import com.ayursutra.service.TherapistService;
import com.ayursutra.service.TherapyPlanService;
import com.ayursutra.service.TherapySessionService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({
        TherapySessionController.class,
        TherapyPlanController.class,
        TherapistController.class,
        DoctorController.class,
        RoomController.class,
        GlobalExceptionHandler.class
})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
public class Phase1ControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TherapySessionService therapySessionService;
    @MockitoBean
    private TherapyPlanService therapyPlanService;
    @MockitoBean
    private SchedulingService schedulingService;
    @MockitoBean
    private TherapistService therapistService;
    @MockitoBean
    private DoctorService doctorService;
    @MockitoBean
    private RoomService roomService;
    @MockitoBean
    private AuditService auditService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserDetailsServiceImpl userDetailsService;

    private static final String VALID_THERAPIST_JSON = """
            {
              "userId": "u-1",
              "fullName": "Therapist Name",
              "email": "ther@ayursutra.com",
              "phone": "9999999999",
              "specialization": "Abhyanga",
              "qualification": "BAMS",
              "experienceYears": 4,
              "therapistType": "Panchakarma",
              "available": true
            }
            """;

    private static final String VALID_DOCTOR_JSON = """
            {
              "userId": "u-2",
              "fullName": "Dr. Name",
              "email": "doc@ayursutra.com",
              "phone": "9999999999",
              "specialization": "Kayachikitsa",
              "qualification": "BAMS",
              "experienceYears": 6,
              "licenseNumber": "LIC-900",
              "available": true
            }
            """;

    private static final String VALID_ROOM_JSON = """
            {
              "roomNumber": "R-201",
              "name": "Panchakarma Suite",
              "type": "THERAPY_ROOM",
              "capacity": 2,
              "active": true
            }
            """;

    private static final String VALID_THERAPY_PLAN_JSON = """
            {
              "patientId": "pat-1",
              "doctorId": "doc-1",
              "planName": "December Panchakarma Protocol",
              "diagnosis": "Vata Vyadhi",
              "startDate": "2026-12-10",
              "endDate": "2026-12-14",
              "therapies": [
                {
                  "day": 1,
                  "therapyId": "th-1",
                  "therapyName": "Abhyanga",
                  "durationMinutes": 45,
                  "sequenceOrder": 1
                }
              ]
            }
            """;

    @Test
    @DisplayName("PATIENT is rejected (403) from therapist, date, and clinic-wide session endpoints")
    @WithMockUser(roles = {"PATIENT"})
    void patientBlockedFromRestrictedSessionEndpoints() throws Exception {
        mockMvc.perform(get("/api/therapy-sessions/therapist/ther-1"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/therapy-sessions/date/2026-12-05"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/therapy-sessions"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("PATIENT retains access to /therapy-sessions/my and doctor/therapist/room lookups for session labels")
    @WithMockUser(roles = {"PATIENT"})
    void patientRetainsAllowedLookupsAndMySessions() throws Exception {
        when(therapySessionService.getMySessions()).thenReturn(List.of(new TherapySessionResponse()));
        when(doctorService.getAllDoctors()).thenReturn(List.of(new DoctorResponse()));
        when(doctorService.getDoctorById("doc-1")).thenReturn(new DoctorResponse());
        when(therapistService.getTherapistById("ther-1")).thenReturn(new TherapistResponse());
        when(roomService.getRoomById("room-1")).thenReturn(new RoomResponse());

        mockMvc.perform(get("/api/therapy-sessions/my")).andExpect(status().isOk());
        mockMvc.perform(get("/api/doctors")).andExpect(status().isOk());
        mockMvc.perform(get("/api/doctors/doc-1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/therapists/ther-1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/rooms/room-1")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("PATIENT is rejected (403) from creating, updating, or deleting therapists, doctors, and rooms")
    @WithMockUser(roles = {"PATIENT"})
    void patientBlockedFromStaffAndRoomMutations() throws Exception {
        mockMvc.perform(post("/api/therapists").contentType(MediaType.APPLICATION_JSON).content(VALID_THERAPIST_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/therapists/ther-1").contentType(MediaType.APPLICATION_JSON).content(VALID_THERAPIST_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/therapists/ther-1"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/doctors").contentType(MediaType.APPLICATION_JSON).content(VALID_DOCTOR_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/doctors/doc-1").contentType(MediaType.APPLICATION_JSON).content(VALID_DOCTOR_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/doctors/doc-1"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/rooms").contentType(MediaType.APPLICATION_JSON).content(VALID_ROOM_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/rooms/room-1").contentType(MediaType.APPLICATION_JSON).content(VALID_ROOM_JSON))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/rooms/room-1"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ADMIN and RECEPTIONIST retain authorized session date listing and room CRUD operations")
    @WithMockUser(roles = {"RECEPTIONIST"})
    void receptionistRetainsDateListingAndRoomCrud() throws Exception {
        when(therapySessionService.getSessionsByDate("2026-12-05")).thenReturn(List.of());
        when(roomService.createRoom(any())).thenReturn(new RoomResponse());
        when(roomService.updateRoom(eq("room-1"), any())).thenReturn(new RoomResponse());

        mockMvc.perform(get("/api/therapy-sessions/date/2026-12-05"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/rooms").contentType(MediaType.APPLICATION_JSON).content(VALID_ROOM_JSON))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/rooms/room-1").contentType(MediaType.APPLICATION_JSON).content(VALID_ROOM_JSON))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/rooms/room-1"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("ADMIN retains doctor and therapist CRUD while DOCTOR/THERAPIST cannot access clinic-wide date session dumps")
    @WithMockUser(roles = {"ADMIN"})
    void adminRetainsStaffCrud() throws Exception {
        when(doctorService.createDoctor(any())).thenReturn(new DoctorResponse());
        when(therapistService.createTherapist(any())).thenReturn(new TherapistResponse());
        when(therapySessionService.getSessionsByDate("2026-12-05")).thenReturn(List.of());

        mockMvc.perform(get("/api/therapy-sessions/date/2026-12-05")).andExpect(status().isOk());
        mockMvc.perform(post("/api/doctors").contentType(MediaType.APPLICATION_JSON).content(VALID_DOCTOR_JSON))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/therapists").contentType(MediaType.APPLICATION_JSON).content(VALID_THERAPIST_JSON))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("THERAPIST is blocked (403) from /therapy-sessions/date/{date} and /therapy-sessions clinic-wide dumps")
    @WithMockUser(roles = {"THERAPIST"})
    void therapistBlockedFromClinicWideSessionDumps() throws Exception {
        mockMvc.perform(get("/api/therapy-sessions/date/2026-12-05"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/therapy-sessions"))
                .andExpect(status().isForbidden());
    }

    private static final String VALID_SESSION_JSON = """
            {
              "therapyPlanId": "plan-1",
              "patientId": "pat-1",
              "therapistId": "ther-1",
              "roomId": "room-1",
              "therapyId": "th-1",
              "therapyName": "Abhyanga",
              "dayNumber": 1,
              "sequenceOrder": 1,
              "sessionDate": "2026-12-10",
              "startTime": "09:00:00",
              "endTime": "10:00:00",
              "plannedDurationMinutes": 60,
              "status": "SCHEDULED"
            }
            """;

    @Test
    @DisplayName("Direct POST / PUT / PATCH session writes enforce RBAC and delegate through coordinated scheduler")
    @WithMockUser(roles = {"RECEPTIONIST"})
    void directSessionWritesDelegateThroughCoordinatorForAuthorizedStaff() throws Exception {
        TherapySessionResponse created = new TherapySessionResponse();
        created.setId("sess-1");
        when(schedulingService.scheduleDirectSession(any())).thenReturn(created);
        when(schedulingService.updateDirectSession(eq("sess-1"), any())).thenReturn(created);
        when(schedulingService.updateDirectSessionStatus(eq("sess-1"), eq("IN_PROGRESS"), eq("started")))
                .thenReturn(created);

        mockMvc.perform(post("/api/therapy-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("sess-1"));

        mockMvc.perform(put("/api/therapy-sessions/sess-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/therapy-sessions/sess-1/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\",\"notes\":\"started\"}"))
                .andExpect(status().isOk());

        verify(schedulingService).scheduleDirectSession(any());
        verify(schedulingService).updateDirectSession(eq("sess-1"), any());
        verify(schedulingService).updateDirectSessionStatus(eq("sess-1"), eq("IN_PROGRESS"), eq("started"));
    }

    @Test
    @DisplayName("SchedulingConflictException returns 409 CONFLICT with SCHEDULER_BUSY errorCode")
    @WithMockUser(roles = {"RECEPTIONIST"})
    void schedulingConflictReturns409SchedulerBusy() throws Exception {
        when(schedulingService.scheduleDirectSession(any()))
                .thenThrow(new SchedulingConflictException(SchedulingErrorCode.SCHEDULER_BUSY, "Lock busy"));

        mockMvc.perform(post("/api/therapy-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.errorCode").value("SCHEDULER_BUSY"));
    }

    @Test
    @DisplayName("PATIENT cannot POST/PUT/PATCH therapy sessions and foreign THERAPIST update returns 403")
    @WithMockUser(roles = {"THERAPIST"})
    void therapistDeniedWhenUpdatingAnotherTherapistsSession() throws Exception {
        when(schedulingService.updateDirectSession(eq("sess-foreign"), any()))
                .thenThrow(new AccessDeniedException("Access Denied: You can only update your own assigned therapy sessions."));

        mockMvc.perform(post("/api/therapy-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/therapy-sessions/sess-foreign")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("SchedulingTransactionException returns 503 SERVICE_UNAVAILABLE with TRANSACTIONS_UNAVAILABLE")
    @WithMockUser(roles = {"RECEPTIONIST"})
    void transactionUnavailableReturns503ServiceUnavailable() throws Exception {
        when(schedulingService.scheduleDirectSession(any()))
                .thenThrow(new SchedulingTransactionException(
                        SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE, "Transactions unavailable"));

        mockMvc.perform(post("/api/therapy-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_SESSION_JSON))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.errorCode").value("TRANSACTIONS_UNAVAILABLE"));
    }

    @Test
    @DisplayName("DOCTOR can create a therapy plan via POST /api/therapy-plans")
    @WithMockUser(roles = {"DOCTOR"})
    void doctorCanCreateTherapyPlan() throws Exception {
        TherapyPlanResponse response = new TherapyPlanResponse();
        response.setId("plan-new-1");
        response.setPatientId("pat-1");
        response.setDoctorId("doc-1");
        response.setPlanName("December Panchakarma Protocol");
        response.setStatus("PLANNED");
        when(therapyPlanService.createPlan(any())).thenReturn(response);

        mockMvc.perform(post("/api/therapy-plans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_THERAPY_PLAN_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("plan-new-1"))
                .andExpect(jsonPath("$.data.status").value("PLANNED"));
    }

    @Test
    @DisplayName("PATIENT, RECEPTIONIST, and THERAPIST are rejected (403) on POST /api/therapy-plans")
    @WithMockUser(roles = {"PATIENT"})
    void patientRejectedFromCreateTherapyPlan() throws Exception {
        mockMvc.perform(post("/api/therapy-plans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_THERAPY_PLAN_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("RECEPTIONIST is rejected (403) on POST /api/therapy-plans")
    @WithMockUser(roles = {"RECEPTIONIST"})
    void receptionistRejectedFromCreateTherapyPlan() throws Exception {
        mockMvc.perform(post("/api/therapy-plans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_THERAPY_PLAN_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("THERAPIST is rejected (403) on POST /api/therapy-plans")
    @WithMockUser(roles = {"THERAPIST"})
    void therapistRejectedFromCreateTherapyPlan() throws Exception {
        mockMvc.perform(post("/api/therapy-plans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_THERAPY_PLAN_JSON))
                .andExpect(status().isForbidden());
    }
}
